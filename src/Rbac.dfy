// =============================================================================
// Rbac.dfy -- core model of a role-based access control (RBAC) system.
//
// Users hold roles, roles grant permissions, and a permission is an action on
// a named resource. Some pairs of roles conflict (separation of duties).
// Access is allowed iff one of the user's roles grants the permission.
//
// Properties proved in this file:
//   P1  Unauthorized-access prevention (default deny)
//   P2  Revocation correctness (a revoked role grants nothing; revoking never
//       escalates privileges)
//   P3  Separation of duties (no user holds two conflicting roles)
//   P4  Invariant preservation (every operation keeps Valid(s))
//
// See docs/properties.md for a map from each property to its lemmas.
// =============================================================================

module Rbac {

  // ---------------------------------------------------------------------------
  // Vocabulary
  // ---------------------------------------------------------------------------

  datatype Action = Read | Write | Execute | Approve

  // Resources are identified by name, e.g. "file:payroll", "service:billing".
  type Resource = string

  datatype Permission = Perm(action: Action, resource: Resource)

  type User = string
  type Role = string

  // The whole system state.
  //   userRoles : which roles each user holds
  //   rolePerms : which permissions each role grants; its domain is the set
  //               of roles that exist
  //   conflicts : pairs of roles no single user may hold together
  datatype State = State(
    userRoles: map<User, set<Role>>,
    rolePerms: map<Role, set<Permission>>,
    conflicts: set<(Role, Role)>
  )

  // The empty system: no users, no roles, no conflicts.
  function Init(): State {
    State(map[], map[], {})
  }

  // Total lookups: an unknown user holds no roles, an unknown role grants
  // nothing. This is what makes "default deny" fall out of the definitions.
  function RolesOf(s: State, u: User): set<Role> {
    if u in s.userRoles then s.userRoles[u] else {}
  }

  function PermsOf(s: State, r: Role): set<Permission> {
    if r in s.rolePerms then s.rolePerms[r] else {}
  }

  // Conflicts are stored as ordered pairs but read symmetrically.
  predicate Conflicting(s: State, r1: Role, r2: Role) {
    (r1, r2) in s.conflicts || (r2, r1) in s.conflicts
  }

  // ---------------------------------------------------------------------------
  // The access decision
  // ---------------------------------------------------------------------------

  // Allow iff one of the user's roles grants the permission; deny otherwise.
  predicate CanAccess(s: State, u: User, p: Permission) {
    exists r | r in RolesOf(s, u) :: p in PermsOf(s, r)
  }

  // An executable reference monitor, written as an explicit loop over the
  // user's roles and proved equivalent to the specification above.
  method CheckAccess(s: State, u: User, p: Permission) returns (allowed: bool)
    ensures allowed <==> CanAccess(s, u, p)
  {
    allowed := false;
    var remaining := RolesOf(s, u);
    while remaining != {}
      invariant remaining <= RolesOf(s, u)
      invariant allowed <==> exists r :: r in RolesOf(s, u) - remaining && p in PermsOf(s, r)
      decreases |remaining|
    {
      var r :| r in remaining;
      if p in PermsOf(s, r) {
        allowed := true;
      }
      remaining := remaining - {r};
    }
    assert RolesOf(s, u) - remaining == RolesOf(s, u);
  }

  // ---------------------------------------------------------------------------
  // The validity invariant
  // ---------------------------------------------------------------------------

  // Every role a user holds actually exists.
  predicate RolesKnown(s: State) {
    forall u, r :: u in s.userRoles && r in s.userRoles[u] ==> r in s.rolePerms
  }

  // Every conflict names two distinct, existing roles.
  predicate ConflictsWellFormed(s: State) {
    forall c :: c in s.conflicts ==> c.0 in s.rolePerms && c.1 in s.rolePerms && c.0 != c.1
  }

  // P3: no user holds two conflicting roles.
  predicate SeparationOfDuties(s: State) {
    forall u, r1, r2 :: u in s.userRoles && r1 in s.userRoles[u] && r2 in s.userRoles[u]
      ==> !Conflicting(s, r1, r2)
  }

  predicate Valid(s: State) {
    RolesKnown(s) && ConflictsWellFormed(s) && SeparationOfDuties(s)
  }

  // ---------------------------------------------------------------------------
  // Guards: when an operation is allowed to change the state.
  // An operation whose guard fails returns the state unchanged.
  // ---------------------------------------------------------------------------

  // A role may be assigned only if it exists and conflicts with none of the
  // roles the user already holds.
  predicate CanAssign(s: State, u: User, r: Role) {
    r in s.rolePerms && forall r' | r' in RolesOf(s, u) :: !Conflicting(s, r, r')
  }

  // A conflict may be declared only between two distinct existing roles that
  // no user currently holds together (otherwise the new rule would already be
  // violated).
  predicate CanAddConflict(s: State, r1: Role, r2: Role) {
    && r1 in s.rolePerms
    && r2 in s.rolePerms
    && r1 != r2
    && forall u | u in s.userRoles :: !(r1 in s.userRoles[u] && r2 in s.userRoles[u])
  }

  // Frame lemma: shrinking users' role sets and the conflict set cannot break
  // separation of duties.
  lemma SoDFrame(s: State, s': State)
    requires SeparationOfDuties(s)
    requires s'.conflicts <= s.conflicts
    requires forall v | v in s'.userRoles :: v in s.userRoles && s'.userRoles[v] <= s.userRoles[v]
    ensures SeparationOfDuties(s')
  {
    forall v, a, b | v in s'.userRoles && a in s'.userRoles[v] && b in s'.userRoles[v]
      ensures !Conflicting(s', a, b)
    {
      assert a in s.userRoles[v] && b in s.userRoles[v];
      assert !Conflicting(s, a, b);
    }
  }

  // ---------------------------------------------------------------------------
  // Operations (P4: every one of them requires and ensures Valid)
  // ---------------------------------------------------------------------------

  // Create a role that grants nothing yet. No-op if the role already exists.
  function AddRole(s: State, r: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
    ensures r in s'.rolePerms
    ensures r in s.rolePerms ==> s' == s
    ensures r !in s.rolePerms ==> s'.rolePerms == s.rolePerms[r := {}]
    ensures s'.userRoles == s.userRoles && s'.conflicts == s.conflicts
  {
    if r in s.rolePerms then s
    else
      var s' := s.(rolePerms := s.rolePerms[r := {}]);
      SoDFrame(s, s');
      s'
  }

  // Let role r grant permission p. No-op if r does not exist.
  function GrantPermission(s: State, r: Role, p: Permission): (s': State)
    requires Valid(s)
    ensures Valid(s')
    ensures r in s.rolePerms ==> PermsOf(s', r) == PermsOf(s, r) + {p}
    ensures r !in s.rolePerms ==> s' == s
    ensures forall r' :: r' != r ==> PermsOf(s', r') == PermsOf(s, r')
    ensures s'.userRoles == s.userRoles && s'.conflicts == s.conflicts
  {
    if r in s.rolePerms then
      var s' := s.(rolePerms := s.rolePerms[r := s.rolePerms[r] + {p}]);
      SoDFrame(s, s');
      s'
    else
      s
  }

  // Stop role r from granting permission p.
  function RevokePermission(s: State, r: Role, p: Permission): (s': State)
    requires Valid(s)
    ensures Valid(s')
    ensures PermsOf(s', r) == PermsOf(s, r) - {p}
    ensures forall r' :: r' != r ==> PermsOf(s', r') == PermsOf(s, r')
    ensures s'.userRoles == s.userRoles && s'.conflicts == s.conflicts
  {
    if r in s.rolePerms then
      var s' := s.(rolePerms := s.rolePerms[r := s.rolePerms[r] - {p}]);
      SoDFrame(s, s');
      s'
    else
      s
  }

  // Declare r1 and r2 mutually exclusive. Refused (no-op) unless CanAddConflict.
  function AddConflict(s: State, r1: Role, r2: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
    ensures CanAddConflict(s, r1, r2) ==> s' == s.(conflicts := s.conflicts + {(r1, r2)})
    ensures !CanAddConflict(s, r1, r2) ==> s' == s
  {
    if CanAddConflict(s, r1, r2) then
      var s' := s.(conflicts := s.conflicts + {(r1, r2)});
      assert SeparationOfDuties(s') by {
        forall u, a, b | u in s'.userRoles && a in s'.userRoles[u] && b in s'.userRoles[u]
          ensures !Conflicting(s', a, b)
        {
          assert !Conflicting(s, a, b);
        }
      }
      s'
    else
      s
  }

  // Give user u role r. Refused (no-op) unless CanAssign: this is where
  // separation of duties is enforced.
  function AssignRole(s: State, u: User, r: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
    ensures CanAssign(s, u, r) ==> RolesOf(s', u) == RolesOf(s, u) + {r}
    ensures !CanAssign(s, u, r) ==> s' == s
    ensures forall v :: v != u ==> RolesOf(s', v) == RolesOf(s, v)
    ensures s'.rolePerms == s.rolePerms && s'.conflicts == s.conflicts
  {
    if CanAssign(s, u, r) then
      var s' := s.(userRoles := s.userRoles[u := RolesOf(s, u) + {r}]);
      assert SeparationOfDuties(s') by {
        forall v, a, b | v in s'.userRoles && a in s'.userRoles[v] && b in s'.userRoles[v]
          ensures !Conflicting(s', a, b)
        {
          if v != u {
            assert a in s.userRoles[v] && b in s.userRoles[v];
            assert !Conflicting(s, a, b);
          } else if a == r && b == r {
            // A valid state has no reflexive conflicts.
            assert (r, r) !in s.conflicts;
          } else if a == r {
            assert b in RolesOf(s, u);   // r was checked against b
            assert !Conflicting(s, r, b);
          } else if b == r {
            assert a in RolesOf(s, u);   // r was checked against a
            assert !Conflicting(s, r, a);
          } else {
            assert u in s.userRoles;
            assert a in s.userRoles[u] && b in s.userRoles[u];  // old roles
            assert !Conflicting(s, a, b);
          }
        }
      }
      s'
    else
      s
  }

  // Take role r away from user u.
  function RevokeRole(s: State, u: User, r: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
    ensures RolesOf(s', u) == RolesOf(s, u) - {r}
    ensures forall v :: v != u ==> RolesOf(s', v) == RolesOf(s, v)
    ensures s'.rolePerms == s.rolePerms && s'.conflicts == s.conflicts
  {
    if u in s.userRoles then
      var s' := s.(userRoles := s.userRoles[u := s.userRoles[u] - {r}]);
      SoDFrame(s, s');
      s'
    else
      s
  }

  // Delete role r entirely: from every user, from the role table and from
  // every conflict that mentions it.
  function DeleteRole(s: State, r: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
    ensures r !in s'.rolePerms
    ensures forall v :: RolesOf(s', v) == RolesOf(s, v) - {r}
    ensures forall r' :: r' != r ==> PermsOf(s', r') == PermsOf(s, r')
  {
    var s' := State(
      map v | v in s.userRoles :: s.userRoles[v] - {r},
      s.rolePerms - {r},
      set c | c in s.conflicts && c.0 != r && c.1 != r
    );
    SoDFrame(s, s');
    s'
  }

  // ---------------------------------------------------------------------------
  // Operation traces (used to state P3 and P4 over all reachable states)
  // ---------------------------------------------------------------------------

  datatype Op =
    | AddRoleOp(role: Role)
    | GrantOp(role: Role, perm: Permission)
    | RevokePermOp(role: Role, perm: Permission)
    | AddConflictOp(first: Role, second: Role)
    | AssignOp(user: User, role: Role)
    | RevokeOp(user: User, role: Role)
    | DeleteRoleOp(role: Role)

  function Apply(s: State, op: Op): (s': State)
    requires Valid(s)
    ensures Valid(s')
  {
    match op
    case AddRoleOp(r)          => AddRole(s, r)
    case GrantOp(r, p)         => GrantPermission(s, r, p)
    case RevokePermOp(r, p)    => RevokePermission(s, r, p)
    case AddConflictOp(r1, r2) => AddConflict(s, r1, r2)
    case AssignOp(u, r)        => AssignRole(s, u, r)
    case RevokeOp(u, r)        => RevokeRole(s, u, r)
    case DeleteRoleOp(r)       => DeleteRole(s, r)
  }

  function ApplyAll(s: State, ops: seq<Op>): (s': State)
    requires Valid(s)
    ensures Valid(s')
    decreases |ops|
  {
    if |ops| == 0 then s else ApplyAll(Apply(s, ops[0]), ops[1..])
  }

  // A state is reachable if some sequence of operations produces it from Init.
  ghost predicate Reachable(s: State) {
    exists ops: seq<Op> :: s == ApplyAll(Init(), ops)
  }

  // ===========================================================================
  // P1  Unauthorized-access prevention (default deny)
  // ===========================================================================

  // The initial system denies every request.
  lemma InitDeniesEverything(u: User, p: Permission)
    ensures !CanAccess(Init(), u, p)
  {
  }

  // A user without roles (in particular an unknown user) is denied everything.
  lemma NoRolesNoAccess(s: State, u: User, p: Permission)
    requires RolesOf(s, u) == {}
    ensures !CanAccess(s, u, p)
  {
  }

  lemma UnknownUserDenied(s: State, u: User, p: Permission)
    requires u !in s.userRoles
    ensures !CanAccess(s, u, p)
  {
  }

  // A permission that no role grants is denied to everybody.
  lemma UngrantedPermissionDenied(s: State, u: User, p: Permission)
    requires forall r | r in s.rolePerms :: p !in s.rolePerms[r]
    ensures !CanAccess(s, u, p)
  {
  }

  // Every allowed request is justified by an existing role that the user
  // holds and that explicitly grants the permission.
  lemma AccessIsJustified(s: State, u: User, p: Permission)
    requires Valid(s)
    requires CanAccess(s, u, p)
    ensures exists r :: r in RolesOf(s, u) && r in s.rolePerms && p in s.rolePerms[r]
  {
  }

  // Conversely: if none of the user's roles grants p, the request is denied.
  lemma DenyUnlessGranted(s: State, u: User, p: Permission)
    requires forall r | r in RolesOf(s, u) :: p !in PermsOf(s, r)
    ensures !CanAccess(s, u, p)
  {
  }

  // ===========================================================================
  // P2  Revocation correctness
  // ===========================================================================

  // After RevokeRole(s, u, r): u no longer holds r, and u's access is exactly
  // what u's *other* roles grant -- the revoked role contributes nothing.
  lemma RevokedRoleGrantsNothing(s: State, u: User, r: Role, p: Permission)
    requires Valid(s)
    ensures r !in RolesOf(RevokeRole(s, u, r), u)
    ensures CanAccess(RevokeRole(s, u, r), u, p)
        <==> exists r' :: r' in RolesOf(s, u) && r' != r && p in PermsOf(s, r')
  {
    var s' := RevokeRole(s, u, r);
    if CanAccess(s', u, p) {
      var w :| w in RolesOf(s', u) && p in PermsOf(s', w);
      assert w in RolesOf(s, u) && w != r && p in PermsOf(s, w);
    }
    if exists r' :: r' in RolesOf(s, u) && r' != r && p in PermsOf(s, r') {
      var w :| w in RolesOf(s, u) && w != r && p in PermsOf(s, w);
      assert w in RolesOf(s', u) && p in PermsOf(s', w);
    }
  }

  // If r was u's only route to p, then after revoking r, u is denied p.
  lemma RevokingSoleGrantDenies(s: State, u: User, r: Role, p: Permission)
    requires Valid(s)
    requires forall r' | r' in RolesOf(s, u) && p in PermsOf(s, r') :: r' == r
    ensures !CanAccess(RevokeRole(s, u, r), u, p)
  {
  }

  // Revoking a role never gives anybody new access.
  lemma RevokeRoleNeverEscalates(s: State, u: User, r: Role, v: User, p: Permission)
    requires Valid(s)
    ensures CanAccess(RevokeRole(s, u, r), v, p) ==> CanAccess(s, v, p)
  {
    var s' := RevokeRole(s, u, r);
    if CanAccess(s', v, p) {
      var w :| w in RolesOf(s', v) && p in PermsOf(s', w);
      assert w in RolesOf(s, v);
    }
  }

  // Revoking a role from u leaves everybody else's access unchanged.
  lemma RevokeRoleOnlyAffectsTarget(s: State, u: User, r: Role, v: User, p: Permission)
    requires Valid(s)
    requires v != u
    ensures CanAccess(RevokeRole(s, u, r), v, p) == CanAccess(s, v, p)
  {
  }

  // After revoking p from r, role r no longer grants p ...
  lemma RevokedPermissionGone(s: State, r: Role, p: Permission)
    requires Valid(s)
    ensures p !in PermsOf(RevokePermission(s, r, p), r)
  {
  }

  // ... and if r was the only role granting p, nobody can access p any more.
  lemma RevokingSolePermissionDenies(s: State, r: Role, p: Permission, v: User)
    requires Valid(s)
    requires forall r' | r' in s.rolePerms && p in s.rolePerms[r'] :: r' == r
    ensures !CanAccess(RevokePermission(s, r, p), v, p)
  {
    var s' := RevokePermission(s, r, p);
    if CanAccess(s', v, p) {
      var w :| w in RolesOf(s', v) && p in PermsOf(s', w);
      assert w != r;
      assert p in PermsOf(s, w);
    }
  }

  // Revoking a permission never gives anybody new access.
  lemma RevokePermissionNeverEscalates(s: State, r: Role, q: Permission, v: User, p: Permission)
    requires Valid(s)
    ensures CanAccess(RevokePermission(s, r, q), v, p) ==> CanAccess(s, v, p)
  {
    var s' := RevokePermission(s, r, q);
    if CanAccess(s', v, p) {
      var w :| w in RolesOf(s', v) && p in PermsOf(s', w);
      assert p in PermsOf(s, w);
    }
  }

  // A deleted role is held by nobody and grants nothing.
  lemma DeletedRoleGrantsNothing(s: State, r: Role, v: User)
    requires Valid(s)
    ensures r !in RolesOf(DeleteRole(s, r), v)
    ensures PermsOf(DeleteRole(s, r), r) == {}
  {
  }

  // Deleting a role never gives anybody new access.
  lemma DeleteRoleNeverEscalates(s: State, r: Role, v: User, p: Permission)
    requires Valid(s)
    ensures CanAccess(DeleteRole(s, r), v, p) ==> CanAccess(s, v, p)
  {
    var s' := DeleteRole(s, r);
    if CanAccess(s', v, p) {
      var w :| w in RolesOf(s', v) && p in PermsOf(s', w);
      assert w != r && w in RolesOf(s, v);
      assert p in PermsOf(s, w);
    }
  }

  // The revoking operations.
  predicate IsRevocation(op: Op) {
    op.RevokePermOp? || op.RevokeOp? || op.DeleteRoleOp?
  }

  // Any sequence of revocations, applied to any valid state, never escalates
  // anybody's privileges.
  lemma RevocationsNeverEscalate(s: State, ops: seq<Op>, v: User, p: Permission)
    requires Valid(s)
    requires forall i | 0 <= i < |ops| :: IsRevocation(ops[i])
    ensures CanAccess(ApplyAll(s, ops), v, p) ==> CanAccess(s, v, p)
    decreases |ops|
  {
    if |ops| > 0 {
      var s1 := Apply(s, ops[0]);
      RevocationsNeverEscalate(s1, ops[1..], v, p);
      match ops[0]
      case RevokePermOp(r, q) => RevokePermissionNeverEscalates(s, r, q, v, p);
      case RevokeOp(u, r)     => RevokeRoleNeverEscalates(s, u, r, v, p);
      case DeleteRoleOp(r)    => DeleteRoleNeverEscalates(s, r, v, p);
    }
  }

  // ===========================================================================
  // P3  Separation of duties
  // ===========================================================================

  // In every valid state, no user holds two conflicting roles.
  lemma NoUserHoldsConflictingRoles(s: State, u: User, r1: Role, r2: Role)
    requires Valid(s)
    requires r1 in RolesOf(s, u) && r2 in RolesOf(s, u)
    ensures !Conflicting(s, r1, r2)
  {
  }

  // Assigning a role that conflicts with one the user already holds is refused.
  lemma ConflictingAssignmentRefused(s: State, u: User, held: Role, r: Role)
    requires Valid(s)
    requires held in RolesOf(s, u)
    requires Conflicting(s, held, r)
    ensures AssignRole(s, u, r) == s
    ensures r !in RolesOf(AssignRole(s, u, r), u)
  {
    assert !CanAssign(s, u, r);
    if r in RolesOf(s, u) {
      NoUserHoldsConflictingRoles(s, u, held, r);
    }
  }

  // Separation of duties holds in every state reachable from Init.
  lemma SeparationOfDutiesAlwaysHolds(ops: seq<Op>, u: User, r1: Role, r2: Role)
    requires r1 in RolesOf(ApplyAll(Init(), ops), u)
    requires r2 in RolesOf(ApplyAll(Init(), ops), u)
    ensures !Conflicting(ApplyAll(Init(), ops), r1, r2)
  {
    ReachableStatesAreValid(ops);
    NoUserHoldsConflictingRoles(ApplyAll(Init(), ops), u, r1, r2);
  }

  // ===========================================================================
  // P4  Invariant preservation
  // ===========================================================================
  // Each operation above carries `requires Valid(s) ensures Valid(s')`, which
  // Dafny checks when it verifies the operation. The lemmas below collect
  // those facts and lift them to whole traces.

  lemma InitIsValid()
    ensures Valid(Init())
  {
  }

  lemma EveryOperationPreservesValid(s: State, op: Op)
    requires Valid(s)
    ensures Valid(Apply(s, op))
  {
  }

  // Every state reachable from Init by any sequence of operations is valid.
  lemma ReachableStatesAreValid(ops: seq<Op>)
    ensures Valid(ApplyAll(Init(), ops))
  {
    InitIsValid();
  }

  lemma ReachableImpliesValid(s: State)
    requires Reachable(s)
    ensures Valid(s)
  {
    var ops :| s == ApplyAll(Init(), ops);
    ReachableStatesAreValid(ops);
  }
}
