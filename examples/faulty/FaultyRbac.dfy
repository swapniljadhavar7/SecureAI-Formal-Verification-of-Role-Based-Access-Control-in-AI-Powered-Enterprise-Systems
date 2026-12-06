// =============================================================================
// FaultyRbac.dfy -- deliberately buggy implementations.
//
// Each module below re-implements one piece of src/Rbac.dfy with a realistic
// bug, but keeps the *same specification*. Dafny must REJECT every one of
// them. This file is expected to fail verification:
//
//   dafny verify examples/faulty/FaultyRbac.dfy     # must report errors
//
// Every line where the verifier is expected to report an error is marked with
// "EXPECTED-ERROR". scripts/check.sh checks that the reported errors are
// exactly those lines, so each bug is caught, and caught by the intended check.
//
//   Fault  Bug                                         Property violated
//   -----  ------------------------------------------  -----------------
//   F1     access check fails open for unknown users   P1 default deny
//   F2     access loop overwrites instead of OR-ing    P1 (monitor != spec)
//   F3     revoking a user's last role is skipped      P2 revoked role grants nothing
//   F4     revocation hands out a fallback role        P2 no escalation
//   F5     role assignment skips the conflict check    P3 / P4
//   F6     conflict added while a user violates it     P3 / P4
//   F7     role deleted but left on users              P4 invariant
// =============================================================================

include "../../src/Rbac.dfy"

// F1 -- "Fail open": users that are not in the system are let through, e.g.
// because a lookup error was treated as success.
module F1_FailOpenAccess {
  import opened Rbac

  predicate FaultyCanAccess(s: State, u: User, p: Permission) {
    u !in s.userRoles || exists r | r in RolesOf(s, u) :: p in PermsOf(s, r)
  }

  lemma DefaultDeny(s: State, u: User, p: Permission)
    requires RolesOf(s, u) == {}
    ensures !FaultyCanAccess(s, u, p)
  {   // EXPECTED-ERROR (postcondition fails: an unknown user is let through)
  }
}

// F2 -- The reference monitor's loop overwrites the decision with the result
// for the *last* role examined, instead of accumulating it.
module F2_LoopOverwrites {
  import opened Rbac

  method CheckAccess(s: State, u: User, p: Permission) returns (allowed: bool)
    ensures allowed <==> CanAccess(s, u, p)
  {
    allowed := false;
    var remaining := RolesOf(s, u);
    while remaining != {}
      invariant remaining <= RolesOf(s, u)
      invariant allowed <==> exists r :: r in RolesOf(s, u) - remaining && p in PermsOf(s, r)   // EXPECTED-ERROR
      decreases |remaining|
    {
      var r :| r in remaining;
      allowed := p in PermsOf(s, r);    // bug: should be `allowed := allowed || ...`
      remaining := remaining - {r};
    }
    assert RolesOf(s, u) - remaining == RolesOf(s, u);
  }
}

// F3 -- "Never lock anybody out": revoking a user's last role is silently
// skipped, so the revoked role keeps granting access.
module F3_LastRoleNotRevoked {
  import opened Rbac

  function RevokeRole(s: State, u: User, r: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
    ensures RolesOf(s', u) == RolesOf(s, u) - {r}
  {
    if u in s.userRoles && s.userRoles[u] != {r} then
      var s' := s.(userRoles := s.userRoles[u := s.userRoles[u] - {r}]);
      SoDFrame(s, s');
      s'
    else
      s   // EXPECTED-ERROR
  }
}

// F4 -- Revocation with a "fallback" role: when a user loses their last role
// they are automatically given Admin so they can still log in. The state stays
// Valid -- the invariant alone does not catch this -- but it is a privilege
// escalation, which the no-escalation lemma rejects.
module F4_FallbackRoleEscalates {
  import opened Rbac

  function RevokeRole(s: State, u: User, r: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
  {
    var s1 := Rbac.RevokeRole(s, u, r);
    if RolesOf(s1, u) == {} then AssignRole(s1, u, "Admin") else s1
  }

  lemma RevokeRoleNeverEscalates(s: State, u: User, r: Role, v: User, p: Permission)
    requires Valid(s)
    ensures CanAccess(RevokeRole(s, u, r), v, p) ==> CanAccess(s, v, p)
  {   // EXPECTED-ERROR (postcondition fails: the fallback role grants new access)
  }
}

// F5 -- Role assignment forgets the separation-of-duties check: it only checks
// that the role exists.
module F5_NoConflictCheck {
  import opened Rbac

  function AssignRole(s: State, u: User, r: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
  {
    if r in s.rolePerms then
      s.(userRoles := s.userRoles[u := RolesOf(s, u) + {r}])   // EXPECTED-ERROR
    else
      s
  }
}

// F6 -- A new conflict is recorded without checking whether some user already
// holds both roles, so the state silently violates separation of duties.
module F6_ConflictAddedBlindly {
  import opened Rbac

  function AddConflict(s: State, r1: Role, r2: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
  {
    if r1 in s.rolePerms && r2 in s.rolePerms && r1 != r2 then
      s.(conflicts := s.conflicts + {(r1, r2)})   // EXPECTED-ERROR
    else
      s
  }
}

// F7 -- Deleting a role removes it from the role table but not from the users
// who hold it: they now hold a role that does not exist.
module F7_DanglingRole {
  import opened Rbac

  function DeleteRole(s: State, r: Role): (s': State)
    requires Valid(s)
    ensures Valid(s')
  {
    State(   // EXPECTED-ERROR (Valid fails: users keep the deleted role)
      s.userRoles,
      s.rolePerms - {r},
      set c | c in s.conflicts && c.0 != r && c.1 != r
    )
  }
}
