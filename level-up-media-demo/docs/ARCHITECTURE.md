# Architecture

How a request becomes a page, how a click becomes a database write, and
where the role checks sit. The run instructions are in the
[README](../README.md).

## The shape of it

Server-first Next.js App Router. There is no client-side data layer: server
components read the database directly, server actions write to it, and the
page re-renders.

```
browser
  │
  ├─ GET  ──→ src/proxy.ts ──→ layout.tsx gate ──→ page.tsx (server component)
  │                                                   │
  │                                                   └─→ src/lib/* ──→ Prisma ──→ Postgres
  │
  └─ click ─→ "use client" component ──→ src/actions/*.ts ("use server")
                                            │
                                            ├─→ runAction()  ── guards, logs, catches
                                            ├─→ src/lib/*     ── the domain logic
                                            └─→ revalidatePath() ──→ page re-renders
```

Next.js 16 renamed Middleware to Proxy, so the middleware is
**`src/proxy.ts`**, not `middleware.ts`.

## Layers

| Layer | Path | Rule |
|---|---|---|
| Routes | `src/app/` | Server components. Read data, pass plain props down. No mutations. |
| Actions | `src/actions/` | `"use server"`. Every mutation lives here. |
| Domain | `src/lib/` | The logic. Pure where it can be; `*-server.ts` touches Prisma. |
| Components | `src/components/` | `ui/` primitives, then one folder per feature. |
| Schema | `prisma/` | Schema, migrations and the seed. |

Pure logic is kept apart from database access on purpose.
`src/lib/clip-payout.ts` decides money and has no Prisma import, so every
branch can be reasoned about (and tested) without a database.

## Routes by role

| Who | Routes |
|---|---|
| Anyone | `/` (home), `/login`, `/signout`, `/api/auth/*` |
| Signed in | `/dashboard` (sends ADMIN to `/admin`, everyone else to `/creator`), `/api/live` |
| CREATOR (and ADMIN) | `/creator`, `/creator/campaigns`, `/creator/campaigns/[id]`, `/creator/campaigns/[id]/start`, `/creator/submit`, `/creator/submissions`, `/creator/accounts`, `/creator/leaderboard`, `/creator/settings` |
| ADMIN only | `/admin`, `/admin/campaigns` (+ `new`, `[id]`, `[id]/edit`, `[id]/pay`, `[id]/applicants`, `[id]/creators`, `[id]/creators/[userId]`, `[id]/accounts`, `[id]/submissions`), `/admin/creators` (+ `[id]`), `/admin/accounts`, `/admin/submissions`, `/admin/leaderboard`, `/admin/logs` |

An admin may open the creator area (the sidebar offers a way back to
`/admin`); a creator may not open the admin area.

## Authentication

NextAuth v5, **JWT session strategy** (there is no session table), with one
provider: email and password, checked with bcrypt (`src/auth.ts`). There is
no sign-up, no social sign-in and no password reset. Accounts come from
`prisma/seed.ts`.

- `src/auth.ts` compares an unknown email against a dummy bcrypt hash
  (`ABSENT_USER_HASH`), so "no such account" takes as long as "wrong
  password" and response time does not reveal who has an account.
- `src/auth.config.ts` refuses sign-in for an unknown or suspended account,
  reads the role from the database at sign-in and stores it in the JWT as
  `ADMIN` or `CREATOR` (any other stored value becomes `CREATOR`).
- The session cookie is named `vanguard-media.session-token`, an old project
  name. That string is also the JWT salt, so a script that mints a session
  must pass it as `salt` to `encode`.

## Reading the session

`getSession()` in `src/lib/session.ts` is the one way server code asks who is
signed in. On top of NextAuth's `auth()` it:

- treats a corrupted cookie as signed out instead of crashing;
- looks the user up in the database, and treats a missing or suspended user
  as signed out;
- replaces the JWT's role with the role in the database, so a demotion takes
  effect on the next request rather than when the cookie expires.

`requireUser()` and `requireAdmin()` throw `UnauthorizedError` when that
answer isn't good enough; `isAdminRole(role)` is the single role test.

## Authorization: three independent layers

Deliberately redundant, because **server actions are not routes**: they can
be called directly with a POST, whatever page they were written for. Each
layer would hold on its own.

1. **`src/proxy.ts`** (from the JWT). Signed out, `/admin/*` and `/creator/*`
   redirect to `/login?callbackUrl=…`. Signed in without the `ADMIN` role,
   `/admin/*` redirects to `/creator`.
2. **`src/app/admin/layout.tsx` and `src/app/creator/layout.tsx`** (from the
   database, through `getSession()`). The admin layout sends a non-admin to
   `/creator`; both send a signed-out visitor to `/login`.
3. **The action itself.** Every admin action starts with `requireAdmin()`;
   every creator action starts with `requireUser()` (or `getSession()`) and
   then checks ownership: a creator can only touch their own linked
   accounts, enrollments and submissions.

| Action file | Guard |
|---|---|
| `campaigns.ts`, `offers.ts`, `trials.ts`, `users.ts`, `search.ts` | `requireAdmin()` on every export |
| `enrollments.ts` | `requireUser()` for apply, leave and the celebration flag; `requireAdmin()` for decide, remove and reinstate |
| `accounts.ts` | `requireUser()` plus ownership for add and remove; `requireAdmin()` for verify, edit and admin remove |
| `submissions.ts` | signed-in, approved on the campaign, and owning each linked account to create; `requireAdmin()` to approve, reject and delete |
| `profile.ts`, `password.ts`, `notifications.ts`, `ranks.ts` | the signed-in user, acting on their own row only |

## Mutations: the `runAction` contract

Every server action wraps its body in `runAction` from
`src/lib/action-result.ts`. It returns `ActionResult<T>` (`{ data }` or
`{ error }`) and never throws at the caller.

```ts
export async function doThing(id: string): Promise<ActionResult> {
  return runAction(
    { kind: "ADMIN", action: "thing.do", targetType: "Thing", targetId: id, success: "Thing done" },
    async () => {
      await requireAdmin();
      // ... the work
      revalidatePath("/where/it/shows");
    },
  );
}
```

- A `UserFacingError` comes back as its own message. Any other throw is
  logged in full and the user sees a generic message, never database text.
- `redirect()` and `notFound()` pass through untouched.
- `success` writes an entry to the activity log (`/admin/logs`), which makes
  the log an audit trail of who did what.

## The `"use client"` boundary

TypeScript and ESLint are silent for both halves of this rule:

- A client component importing a module that reaches Prisma pulls Prisma into
  the browser bundle (`next build` fails with `Can't resolve 'dns'`).
- A server component importing a non-component export from a `"use client"`
  module receives an opaque reference, not the value, and fails at runtime.

So: constants and pure helpers live in a plain module neither side marks;
`"use client"` files export components only; `*-server.ts` holds anything
touching Prisma.

## Data access and live updates

`src/lib/prisma.ts` exports a singleton built on `@prisma/adapter-pg`. Prisma
7 generates into the repo, so types import from `@/generated/prisma/client`.

Live updates are polled, not pushed: `/api/live` returns a version string that
moves when somebody else changed something, and the client polls every 5
seconds (`src/components/live/`). In browser automation, never wait for
`networkidle`: the page never settles.

UI is Base UI (`@base-ui/react`), not Radix or shadcn/ui. Dialogs portal and
unmount when closed.
