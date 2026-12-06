# Verified properties

This page maps each property to the Dafny definitions and lemmas that state and
prove it, the faulty implementation that shows the property has teeth, and the
runtime tests that exercise it.

All lemmas named below are in `src/Rbac.dfy` (module `Rbac`) unless noted.
Lemmas in `src/Policy.dfy` apply the general results to the example company
policy.

## The model in one screen

| Concept | Dafny |
|---|---|
| Action | `datatype Action = Read \| Write \| Execute \| Approve` |
| Permission | `datatype Permission = Perm(action: Action, resource: Resource)` |
| State | `State(userRoles: map<User, set<Role>>, rolePerms: map<Role, set<Permission>>, conflicts: set<(Role, Role)>)` |
| Roles of a user | `RolesOf(s, u)`, which is `{}` for an unknown user |
| Permissions of a role | `PermsOf(s, r)`, which is `{}` for an unknown role |
| Conflict (symmetric) | `Conflicting(s, r1, r2)` |
| Access decision | `CanAccess(s, u, p) == exists r in RolesOf(s, u) :: p in PermsOf(s, r)` |
| Executable monitor | `method CheckAccess(s, u, p) returns (allowed)`, a loop proved to return exactly `CanAccess(s, u, p)` |
| Invariant | `Valid(s) == RolesKnown(s) && ConflictsWellFormed(s) && SeparationOfDuties(s)` |

Operations: `AddRole`, `GrantPermission`, `RevokePermission`, `AddConflict`,
`AssignRole`, `RevokeRole`, `DeleteRole`. `Apply` and `ApplyAll` run one
operation or a sequence of them. An operation whose guard fails (for example
`AssignRole` of a conflicting role) returns the state unchanged.

---

## P1: Unauthorized-access prevention (default deny)

> Access is granted only if one of the user's roles explicitly grants the
> permission. Every other request is denied.

| Lemma | Statement |
|---|---|
| `InitDeniesEverything` | The initial (empty) system denies every request. |
| `NoRolesNoAccess` | A user holding no roles is denied everything. |
| `UnknownUserDenied` | A user not in the system is denied everything. |
| `UngrantedPermissionDenied` | A permission that no role grants is denied to everybody. |
| `DenyUnlessGranted` | If none of `u`'s roles grants `p`, then `u` is denied `p`. |
| `AccessIsJustified` | In a valid state, every allowed request is backed by an existing role the user holds that explicitly grants the permission. |
| `CheckAccess` (postcondition) | The executable monitor returns `true` exactly when `CanAccess` holds. |
| `Policy.AliceCannotApprovePayments`, `Policy.OnlyDaveCanWritePayroll`, `Policy.StrangerDenied` | Concrete instances for the example policy. |

Rejected faulty versions: **F1** (the check fails open for unknown users) and
**F2** (the monitor's loop overwrites the result instead of OR-ing it).

Tests: `EmptySystemDeniesEverything`, `UnknownUserIsDenied`,
`AccessOnlyThroughAGrantingRole`, `RoleWithoutPermissionsGrantsNothing`,
`CheckAccessAgreesWithSpec`.

## P2: Revocation correctness

> A revoked role (or permission) grants nothing, and revoking never escalates
> anyone's privileges.

| Lemma | Statement |
|---|---|
| `RevokedRoleGrantsNothing` | After `RevokeRole(s, u, r)`, `u` does not hold `r`, and `u` can access `p` iff one of `u`'s *other* roles grants it. |
| `RevokingSoleGrantDenies` | If `r` was `u`'s only route to `p`, then after revoking `r`, `u` is denied `p`. |
| `RevokeRoleNeverEscalates` | For every user `v` and permission `p`: access after revoking implies access before. |
| `RevokeRoleOnlyAffectsTarget` | Revoking a role from `u` does not change anyone else's access. |
| `RevokedPermissionGone` | After `RevokePermission(s, r, p)`, role `r` no longer grants `p`. |
| `RevokingSolePermissionDenies` | If `r` was the only role granting `p`, nobody can access `p` afterwards. |
| `RevokePermissionNeverEscalates` | Revoking a permission never gives anybody new access. |
| `DeletedRoleGrantsNothing` | A deleted role is held by nobody and grants nothing. |
| `DeleteRoleNeverEscalates` | Deleting a role never gives anybody new access. |
| `RevocationsNeverEscalate` | Any sequence of revocations (`RevokePermOp`, `RevokeOp`, `DeleteRoleOp`) applied to any valid state never escalates anyone's privileges. Proved by induction over the sequence. |
| `Policy.RevokedApproverCannotApprove`, `Policy.RevokedApproverKeepsEmployeeAccess` | Concrete instances for the example policy. |

Rejected faulty versions: **F3** (revoking a user's last role is skipped) and
**F4** (revocation hands out a fallback `Admin` role). F4 is the interesting
one: the resulting state is still `Valid`, so the invariant alone does not catch
it. Only the no-escalation lemma does.

Tests: `RevokedRoleGrantsNothing`, `RevokingAnUnheldRoleChangesNothing`,
`RevokedPermissionIsGone`, `DeletedRoleDisappearsEverywhere`,
`RevocationNeverEscalates`.

## P3: Separation of duties

> No user ever holds two conflicting roles.

| Definition / lemma | Statement |
|---|---|
| `SeparationOfDuties(s)` | Part of `Valid(s)`: for every user, no two of their roles conflict. |
| `CanAssign` / `AssignRole` | Assignment checks the new role against every role the user already holds (in both directions, because `Conflicting` is symmetric). |
| `CanAddConflict` / `AddConflict` | A conflict can be declared only between two distinct existing roles that no user currently holds together. |
| `NoUserHoldsConflictingRoles` | In every valid state, no user holds two conflicting roles. |
| `ConflictingAssignmentRefused` | Assigning a role that conflicts with one the user already holds leaves the state unchanged. |
| `SeparationOfDutiesAlwaysHolds` | Separation of duties holds in every state reachable from `Init()` by any sequence of operations. |
| `Policy.AliceCannotBecomeApprover` | The Requester cannot be made an Approver. |

Rejected faulty versions: **F5** (assignment skips the conflict check) and
**F6** (a conflict is added while some user already violates it).

Tests: `ConflictingAssignmentIsRefused`, `ConflictIsSymmetric`,
`NonConflictingAssignmentIsAccepted`, `ConflictAlreadyViolatedIsRefused`,
`AssigningAnUnknownRoleIsRefused`.

## P4: Invariant preservation

> Every operation maps a valid state to a valid state.

| Lemma | Statement |
|---|---|
| `requires Valid(s) ensures Valid(s')` | On every operation. Dafny checks these when it verifies the operation's body. |
| `SoDFrame` | Helper: shrinking role sets or the conflict set cannot break separation of duties. |
| `InitIsValid` | The empty system is valid. |
| `EveryOperationPreservesValid` | `Valid(s) ==> Valid(Apply(s, op))` for every `op`. |
| `ReachableStatesAreValid` | `Valid(ApplyAll(Init(), ops))` for every sequence `ops`. |
| `ReachableImpliesValid` | `Reachable(s) ==> Valid(s)`. |
| `Policy.CompanyIsValid` | The example policy is a valid state. |

Rejected faulty versions: **F5**, **F6** and **F7** (a deleted role is left on
the users who held it, so they hold a role that does not exist).

Tests: `CompanyPolicyIsValid`, `LongTraceStaysValid`, and the `Valid` checks in
several other tests.

---

## Reproducing the results

```bash
scripts/check.sh
```

The script verifies `src/` and `tests/` (87 proof obligations, 0 errors),
checks that `examples/faulty/FaultyRbac.dfy` is rejected at exactly its seven
`EXPECTED-ERROR` lines, runs the 17 runtime tests and runs the demo.
