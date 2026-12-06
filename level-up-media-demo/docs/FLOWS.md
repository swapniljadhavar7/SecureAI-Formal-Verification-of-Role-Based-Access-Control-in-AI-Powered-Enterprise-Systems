# Flows

The journeys the demo supports, end to end, with the files that carry them.
Who may do what is in [ARCHITECTURE.md](ARCHITECTURE.md#authorization-three-independent-layers).

## Sign in and land by role

1. `/login` (`src/app/login/page.tsx`) posts email and password to the
   Credentials provider (`src/auth.ts`).
2. `signIn` in `src/auth.config.ts` refuses an unknown or suspended account;
   `jwt` stores the user's id and role in the token.
3. The browser loads `/dashboard` (or the `callbackUrl` it was bounced from),
   which redirects ADMIN to `/admin` and CREATOR to `/creator`.
4. `src/proxy.ts` guards every later request (see ARCHITECTURE.md).

Sign-out is `/signout` (`src/app/signout/route.ts`), which clears the cookie.

## Campaign set-up (admin)

1. `/admin/campaigns/new` → `createCampaign` (`src/actions/campaigns.ts`).
   The form (`src/components/campaigns/campaign-form.tsx`) is parsed by
   `src/lib/campaign-form-data.ts` and validated with `campaignSchema`
   (`src/lib/validation.ts`).
2. `/admin/campaigns/[id]/pay`: the offer ladder (`saveOffer`,
   `archiveOffer`, `assignOffer` in `src/actions/offers.ts`) and the optional
   trial (`saveTrial`, `removeTrial` in `src/actions/trials.ts`).
3. Only `ACTIVE` campaigns are listed for creators.

## Apply and get approved

1. Creator: `/creator/campaigns/[id]` → `applyToCampaign`
   (`src/actions/enrollments.ts`). The enrollment is `APPLIED`.
2. Admin: `/admin/campaigns/[id]/applicants` → `decideEnrollment`. Approving
   places the creator on an offer and, when the campaign has a trial, starts
   it (`startTrial` in `src/lib/trial-server.ts`) unless the admin chose to
   skip it.
3. The creator gets a notification and a one-time "you're in" screen
   (`markEnrollmentCelebrated`).
4. Later: `removeFromCampaign` / `reinstateEnrollment` (admin), or
   `leaveCampaign` (creator, which also soft-removes their linked accounts on
   that campaign).

## Link and verify an account

1. Creator: `/creator/accounts` or `/creator/campaigns/[id]/start` →
   `addLinkedAccount` (`src/actions/accounts.ts`). One account per platform
   per campaign, and a handle can't be active on two campaigns.
2. Admin: `/admin/accounts` → `toggleAccountVerified`. The creator is
   notified. Only verified accounts can be submitted from.
3. Admin corrections: `updateLinkedAccount`, `adminRemoveLinkedAccount`.

## Submit, review, earn

1. Creator: `/creator/submit` → `createSubmission`
   (`src/actions/submissions.ts`). One link per required platform, each from
   the creator's own verified account on that campaign; the links share a
   new `clipGroupId`. Status `PENDING`.
2. Admin: `/admin/submissions` or `/admin/campaigns/[id]/submissions`
   (`src/components/review/submissions-view.tsx`) → `approveSubmission`
   with the view count, or `rejectSubmission` with a reason.
3. Approval writes a `ViewSnapshot` (`MANUAL`) and runs
   `recomputeClipEarning` (`src/lib/earnings.ts`, see DATA-MODEL.md), which
   creates or updates the clip's `Earning`, and refreshes the creator's trial
   state.
4. The creator sees the status and the earning on `/creator/submissions`,
   and the totals on `/creator` (`src/lib/creator-earnings.ts`).

`deleteSubmission` (admin) removes a submission and recomputes its clip.

## Trial decision (admin)

When a trial's numbers are met or its time runs out, the creator moves to
`PENDING_REVIEW`. The admin decides on `/admin/campaigns/[id]/pay` →
`decideCreatorTrial` (`src/actions/trials.ts` → `decideTrial`): pass places
the creator on an offer at full rates; fail ends the trial.

## Rank and leaderboard

`src/lib/creator-progress.ts` computes each creator's rank from four
per-campaign metrics (views, videos, best video, earnings; three of four
benchmarks hold a rank, `src/lib/rank.ts`) and records a `RankEvent` the first
time a rank is reached. `src/lib/leaderboard.ts` ranks creators by views
gained in the last 30 days, within their rank. Shown on `/creator`,
`/creator/leaderboard` and `/admin/leaderboard`.

## Creator management (admin)

`/admin/creators` and `/admin/creators/[id]`: `updateCreatorProfile`,
`suspendCreator` and `reactivateCreator` (`src/actions/users.ts`). A suspended
account can't sign in, and an existing session stops working on its next
request (`getSession()` treats it as signed out). Admin accounts can't be
suspended.

## Activity log

Every action wrapped in `runAction` with a `success` message writes an
`ActivityLog` row, and every unexpected error is logged with its actor and
stack. `/admin/logs` lists them, filterable by kind.
