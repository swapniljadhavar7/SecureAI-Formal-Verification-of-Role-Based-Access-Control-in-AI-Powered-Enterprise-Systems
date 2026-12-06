# Data model

The schema in `prisma/schema.prisma` is the full product's, kept unchanged so
the demo needs no migration of its own. This page covers the part the demo
uses. Every other model (and the unused roles and columns) belongs to a
feature removed from this copy and is never read or written; the comment at
the top of the schema lists them.

## Before you touch the schema

**Never run `prisma migrate dev`** (`npm run db:migrate`). On this database it
demands a destructive reset. Apply migrations with `npx prisma migrate
deploy`; write a new one by hand with `prisma migrate diff` (recipe in
[decisions.md](../decisions.md)).

**Then prove the schema and the database agree**, because `tsc`, ESLint and
`next build` will not tell you:

```bash
npx prisma migrate diff --from-schema prisma/schema.prisma \
  --to-config-datasource --script          # must print "This is an empty migration."
```

**Don't run `prisma format` either.** It reflows hundreds of lines of the
schema for no change in meaning.

Some constraints live only in SQL, because Prisma can't express a partial
unique index. `LinkedAccount` allows one *active* row per `(platform, handle)`
and per `(campaign, user, platform)` (`UNIQUE … WHERE "removedAt" IS NULL`).
The drift check above can't see these, so before changing that area:

```bash
grep -rn "CREATE UNIQUE INDEX" prisma/migrations/
```

## The models the demo uses

| Model | Holds |
|---|---|
| `User` | Both accounts. `role` (`ADMIN` or `CREATOR` here), `passwordHash`, `suspendedAt`, profile fields |
| `Campaign` | A brand deal creators apply to: pay model and rates, caps, required platforms, status |
| `CampaignPayoutTier` | View milestones and their amounts, for `BASE_ONLY` |
| `CampaignOffer`, `CampaignOfferTier` | The rungs of a campaign's pay range. Each approved creator is placed on one |
| `CampaignTrial`, `CampaignTrialTier` | An optional trial new creators start on, at trial rates |
| `CampaignEnrollment` | A creator's application to a campaign, its status, offer and trial state |
| `CampaignSocialLink` | The brand's own accounts, for creators to tag |
| `CampaignContentExample` | Reference videos, as links |
| `LinkedAccount` | A creator's social handle **for one campaign**. Must be verified by an admin before it can be submitted from |
| `Submission` | One posted video on one platform |
| `ViewSnapshot` | A view count at a point in time. The admin enters one when approving |
| `Earning` | What one clip earned on one campaign |
| `RankEvent` | Each rank a creator has reached, once |
| `Notification` | The creator's notification bell |
| `ActivityLog` | Every action taken, by whom, and every error. Shown on `/admin/logs` |

`LinkedAccount` removal is a soft delete (`removedAt`). `Submission`'s foreign
key to it is `ON DELETE RESTRICT`, so a video with earnings can never lose its
account row.

## Clips: the unit that gets paid

A creator posting the same video to several platforms submits it once, with
one link per platform the campaign requires. Those submissions share a
`clipGroupId`, and `Earning` is keyed `clipGroupId @unique`: pay is per video,
not per platform.

`recomputeClipEarning` (`src/lib/earnings.ts`) runs after every approve,
reject or delete. It pays only once every required platform's submission is
approved, resolves which pay structure **this creator** is on
(`resolveCreatorPay`: their offer, or trial terms while on a trial), and hands
the numbers to `computeClipPayout` (`src/lib/clip-payout.ts`), which is pure
and decides the amount:

- **`CPM_LINEAR`**: paid per thousand views, summed across platforms.
- **`BASE_ONLY`**: a guaranteed amount per video, lifted to the highest view
  milestone the **best single platform** reached. A milestone replaces the
  guarantee rather than adding to it.
- **`BASE_PLUS_CPM`**: the guarantee plus CPM on the summed views; milestones
  are ignored.

The campaign's minimum-views gate uses combined views for every model.
`Earning` stores both `viewsCounted` (the combined reach) and `payoutViews`
(the number that decided the money), so a payment can be audited afterwards.

## State machines

```
EnrollStatus  (CampaignEnrollment.status)
  APPLIED → APPROVED | REJECTED;  APPROVED → REMOVED → APPROVED (reinstated)

TrialState  (CampaignEnrollment.trialState)
  NONE → IN_TRIAL → PENDING_REVIEW → PASSED | FAILED
  The app only ever moves IN_TRIAL → PENDING_REVIEW on its own (the numbers
  are met or time ran out). PASSED and FAILED are an admin's decision.

SubStatus  (Submission.status)
  PENDING → APPROVED | REJECTED

CampaignStatus
  DRAFT → ACTIVE → PAUSED → ENDED     (creators only see ACTIVE campaigns)
```

`SubStatus` also has `NEEDS_CHANGES`, and `ViewSource` has `SCREENSHOT` and
`POLL`; nothing in the demo produces them. Approval records views as
`MANUAL`.

## Money

Every monetary column is an integer number of **cents** and its name ends in
`Cents`. Format with `formatCents` from `@/lib/money` and nothing else.
