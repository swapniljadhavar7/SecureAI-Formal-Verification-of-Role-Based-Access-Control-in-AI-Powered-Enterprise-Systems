# Level Up Media (RBAC demo)

A cut-down copy of a creator-campaign dashboard, set up for a classroom
demonstration of role-based access control. It has two roles and two
accounts:

| Role | Email | Password | Lands on |
|---|---|---|---|
| Admin | `admin@example.com` | `Admin123!` | `/admin` |
| Creator | `creator@example.com` | `Creator123!` | `/creator` |

**Creators** apply to brand campaigns, link the social accounts they post
from, and submit the links to their videos. **Admins** run the campaigns,
approve applicants, verify accounts, and review submissions, entering each
video's view count when approving it. Earnings follow from each campaign's
pay terms.

## What to show

- Signed out, `/admin` and `/creator` both redirect to `/login`.
- The creator signs in and lands on `/creator`. Opening any `/admin` page
  sends them back to `/creator`.
- The admin signs in and lands on `/admin`. The admin may also open the
  creator area.
- Calling an admin server action as the creator is refused on the server
  ("Admins only"), whatever the page shows.
- The submit-and-approve flow: the creator submits a TikTok link for Demo
  Brand on `/creator/submit`; the admin approves it on `/admin/submissions`
  with a view count; the earning appears on the creator's
  `/creator/submissions` and `/creator` (5,000 views earns $10.00).

The access rules sit in three independent layers, explained in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md):

1. `src/proxy.ts`: the route guard for `/admin` and `/creator`, from the role
   in the session token.
2. `src/app/admin/layout.tsx` and `src/app/creator/layout.tsx`: the same
   rule, from the role in the database.
3. Each server action: `requireAdmin()` or `requireUser()` from
   `src/lib/session.ts`, plus ownership checks on creator data.

There is no sign-up, social sign-in or password reset: the seed script is
the only way an account is created.

## Run it locally

You need Node.js 20 or later and PostgreSQL.

```bash
docker compose up -d                 # PostgreSQL on localhost:5433 (or use your own)
cp .env.example .env                 # then set AUTH_SECRET (command is in the file)
npm ci                               # also runs `prisma generate`
npx prisma migrate deploy
npm run db:seed                      # the two accounts and a demo campaign
npm run dev                          # http://localhost:3000
```

Only `DATABASE_URL` and `AUTH_SECRET` are required.

Besides the two accounts, the seed creates one active campaign, **Demo
Brand** (TikTok, $2 per 1,000 views, paid once a video reaches 1,000 views).
The creator is already approved on it, with a verified TikTok account,
`@democreator`, so they can submit a link straight away. Running the seed
again resets the accounts' passwords and roles, the campaign, the approval
and the linked account. Submissions and earnings are left as they are.

> **Do not run `npm run db:migrate`.** That script is `prisma migrate dev`,
> which on this database demands a destructive reset. Use
> `npx prisma migrate deploy`.

## Scripts

| Script | Does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js. `start` runs `prisma migrate deploy` first |
| `npm run lint` | ESLint |
| `npm run db:seed` | Create (or reset) the two demo accounts and the Demo Brand campaign |
| `npm run db:studio` | Prisma Studio, to look at the data |

## Documents

| Document | What it covers |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, routes by role, authentication, the three authorization layers, server actions |
| [docs/FLOWS.md](docs/FLOWS.md) | Each journey end to end, with the files that carry it |
| [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | The models the demo uses, how a clip's pay is decided, the state machines |
| [decisions.md](decisions.md) | What was removed for the demo and why, conventions, and pitfalls |

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Base UI
(`@base-ui/react`) · Prisma 7 with `@prisma/adapter-pg` · PostgreSQL ·
NextAuth v5 (email and password).

> The package name and the session cookie still say `vanguard-media`, an
> older project name. Renaming the cookie would sign out every session.
