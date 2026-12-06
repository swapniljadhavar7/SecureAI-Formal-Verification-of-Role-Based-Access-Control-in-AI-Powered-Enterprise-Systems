# Decisions and conventions

**Next.js 16 (App Router) · React 19 · Prisma 7 · PostgreSQL · Tailwind v4 ·
Base UI · NextAuth v5.**

## What this copy is

A demo for a software verification course: role-based access control with
two roles, ADMIN and CREATOR, and one account of each. It was cut down from
the full product, and only what the two roles need for the demo was kept:
sign-in, campaigns, applications, offers and trials, linked accounts,
submissions and their review, earnings, rank and leaderboard, creator
management, notifications and the activity log.

### Removed, and why

| Removed | Why |
|---|---|
| Sign-up, social sign-in, password reset, admin invites | The seed creates the only two accounts; nothing else should |
| The OWNER, COACH, EDITOR, BRAND and AGENCY_OWNER roles, the coach area, impersonation ("view as") | Two roles keep the access rules small enough to verify |
| Studio (deals, scripting, recording, editing pipeline), mentorship, goals and streaks, monthly recap, posting calendar and planner | Separate product areas, not needed to show RBAC |
| Draft review before posting, contracts and signatures | Separate review and legal workflows |
| Automatic view tracking (Apify and YouTube scrapers, the cron job, sync controls, account warm-up) | Needs paid API keys. The admin enters the view count when approving instead |
| File uploads and S3 (logos, screenshots, example videos, avatars) | Needs a storage bucket. Submissions and examples are links |
| Payouts and Stripe, subscriptions and pricing, member-only campaigns | Payment providers are out of scope. Earnings are still computed and shown |
| The marketing landing page and its editor, legal pages, preview pages, share images, sitemap | Not part of the app being verified. `/` is a short page with a sign-in button |
| Cost tracking, analytics pages, Discord, the test suite, deploy files, design and planning docs | Not needed for the demo |

### The database is unchanged

The schema still has every model, enum value and column of the full product,
so no migration was needed and none should be written for the demo. The
models and roles the demo no longer uses are listed in the comment at the
top of `prisma/schema.prisma`. The auth callbacks map any role other than
ADMIN to CREATOR, so an unexpected value in the database can never grant
admin access.

### Small behaviour changes that came with the cuts

- **Rank uses four metrics, not five.** The streak came from goals, which were
  removed. A rank still needs three benchmarks; with the streak always zero
  it already did in effect, so nobody's rank changes.
- **Approving a submission requires a view count**, recorded as a `MANUAL`
  view snapshot. Before, a scraper supplied it.
- **The role is re-read from the database on every server request**
  (`getSession()` in `src/lib/session.ts`), and a suspended account counts as
  signed out. The proxy still uses the role in the token, so the layouts and
  actions are the authoritative check.

## Conventions

- **Money is integer cents**, formatted only by `formatCents` from
  `@/lib/money`. Field names end in `Cents` so the unit is visible.
- **Mutations live in `src/actions/`** and go through `runAction`
  (`src/lib/action-result.ts`), with `requireAdmin()` or `requireUser()` as
  the first line of the body.
- **Design tokens, not freehand utilities.** Type scale is `text-h1`…`text-h6`
  and `text-overline`; three shadows (`shadow-card`, `shadow-dropdown`,
  `shadow-modal`); spacing `gap-8` / `gap-4` / `gap-2`, padding `p-4` / `p-6`.
- **Forms compose the kit** in `src/components/ui/{field,form,combobox}.tsx`
  and `src/components/forms/*`, with server errors via `FormActionState` /
  `fieldErrorsFrom`.
- **Formatting** is Prettier at **100 columns**, with no config file: always
  pass `--print-width 100`, or a bare `npx prettier --write` reflows to 80.
- **ESLint runs `--max-warnings 0`.** A leading `_` marks a deliberately
  unused binding.

## One theme

The UI has one navy theme, held in one `:root` block in `globals.css`. Don't
write a `dark:` utility, a `.dark` rule or a `prefers-color-scheme` query:
`.dark` is only on `<html>` when the viewer's OS asks for dark, so anything
keyed on it shows its light value to everyone else, on a navy ground, under
near-white text. Write the colour plainly.

## Pitfalls that have actually bitten

**1. Schema and database can silently disagree.** `tsc`, ESLint and
`next build` all pass, because the schema and the generated client agree with
each other; only the database disagrees, and users get a `P2022`. After any
schema edit:

```bash
npx prisma migrate diff --from-schema prisma/schema.prisma \
  --to-config-datasource --script          # must print "This is an empty migration."
```

**2. Never run `prisma migrate dev`, or `prisma format`.** The first demands a
destructive reset here; the second reflows hundreds of lines. Write a
migration by hand:

```bash
npx prisma migrate diff --from-config-datasource \
  --to-schema prisma/schema.prisma --script > prisma/migrations/<timestamp>_<name>/migration.sql
```

**3. After a migration, restart `next dev`.** Turbopack keeps the old Prisma
client in memory, so a new column fails with `Unknown field X for select
statement on model Y`.

**4. The `"use client"` boundary.** A client component importing a module
that reaches Prisma pulls Prisma into the browser bundle; a server component
importing a non-component export from a `"use client"` module gets an opaque
reference instead of the value. Neither is caught by `tsc` or ESLint.
Constants and pure helpers go in a plain module; `"use client"` files export
components only; `*-server.ts` holds anything touching Prisma.

**5. `APP_TIMEZONE` is server-only.** "Today" is computed on the server and
passed down as a `"YYYY-MM-DD"` key, or the date shifts on hydration.

**6. Read `next build`'s exit code, not its output.** `✓ Compiled
successfully` prints before the prerender phase, which can still fail. Use
`npx next build > log 2>&1; echo $?`.

**7. Route types are generated.** After adding or deleting a route, run
`npx next typegen` (or a build) so `LayoutProps` and `.next/types` match.
