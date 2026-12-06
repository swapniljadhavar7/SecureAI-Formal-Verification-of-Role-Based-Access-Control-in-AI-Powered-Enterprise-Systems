// =============================================================================
// Policy.dfy -- a concrete example policy for a small company, plus proofs of
// what that specific policy allows and forbids.
//
// The general guarantees (P1-P4) are proved once, for all states, in
// Rbac.dfy. This file shows them applied to one concrete configuration.
// =============================================================================

include "Rbac.dfy"

module Policy {
  import opened Rbac

  // ---- Resources ------------------------------------------------------------
  const Payroll: Resource  := "file:payroll"
  const Handbook: Resource := "file:handbook"
  const Billing: Resource  := "service:billing"

  // ---- Roles ----------------------------------------------------------------
  const Employee: Role     := "Employee"
  const Requester: Role    := "Requester"
  const Approver: Role     := "Approver"
  const Auditor: Role      := "Auditor"
  const PayrollClerk: Role := "PayrollClerk"

  // ---- Users ----------------------------------------------------------------
  const Alice: User := "alice"   // submits payment requests
  const Bob: User   := "bob"     // approves payment requests
  const Carol: User := "carol"   // audits payroll and billing
  const Dave: User  := "dave"    // maintains payroll

  // ---- Permissions ----------------------------------------------------------
  const ReadHandbook: Permission   := Perm(Read, Handbook)
  const ReadPayroll: Permission    := Perm(Read, Payroll)
  const WritePayroll: Permission   := Perm(Write, Payroll)
  const ReadBilling: Permission    := Perm(Read, Billing)
  const SubmitBilling: Permission  := Perm(Write, Billing)
  const ApproveBilling: Permission := Perm(Approve, Billing)
  const RunBilling: Permission     := Perm(Execute, Billing)

  // ---- The policy -----------------------------------------------------------

  function RolePermissions(): map<Role, set<Permission>> {
    map[
      Employee     := {ReadHandbook},
      Requester    := {SubmitBilling, ReadBilling},
      Approver     := {ApproveBilling, ReadBilling},
      Auditor      := {ReadPayroll, ReadBilling},
      PayrollClerk := {ReadPayroll, WritePayroll}
    ]
  }

  function UserAssignments(): map<User, set<Role>> {
    map[
      Alice := {Employee, Requester},
      Bob   := {Employee, Approver},
      Carol := {Employee, Auditor},
      Dave  := {Employee, PayrollClerk}
    ]
  }

  // Separation of duties:
  //   * whoever submits a payment request must not approve it;
  //   * whoever maintains payroll must not audit it.
  function Conflicts(): set<(Role, Role)> {
    {(Requester, Approver), (PayrollClerk, Auditor)}
  }

  function Company(): State {
    State(UserAssignments(), RolePermissions(), Conflicts())
  }

  // ---- The policy is a valid state --------------------------------------------

  lemma CompanyIsValid()
    ensures Valid(Company())
  {
    var s := Company();
    assert RolesKnown(s);
    assert ConflictsWellFormed(s);
    assert SeparationOfDuties(s) by {
      forall u, r1, r2 | u in s.userRoles && r1 in s.userRoles[u] && r2 in s.userRoles[u]
        ensures !Conflicting(s, r1, r2)
      {
        assert u == Alice || u == Bob || u == Carol || u == Dave;
      }
    }
  }

  // ---- What the policy allows ---------------------------------------------------

  lemma AliceCanSubmitPayments()
    ensures CanAccess(Company(), Alice, SubmitBilling)
  {
    assert Requester in RolesOf(Company(), Alice);
  }

  lemma BobCanApprovePayments()
    ensures CanAccess(Company(), Bob, ApproveBilling)
  {
    assert Approver in RolesOf(Company(), Bob);
  }

  // ---- What the policy forbids (P1) --------------------------------------------

  // The requester cannot approve: none of Alice's roles grants Approve.
  lemma AliceCannotApprovePayments()
    ensures !CanAccess(Company(), Alice, ApproveBilling)
  {
    assert RolesOf(Company(), Alice) == {Employee, Requester};
  }

  // Only the payroll clerk may change payroll.
  lemma OnlyDaveCanWritePayroll(u: User)
    requires u != Dave
    ensures !CanAccess(Company(), u, WritePayroll)
  {
    var s := Company();
    forall r | r in RolesOf(s, u)
      ensures WritePayroll !in PermsOf(s, r)
    {
      assert r != PayrollClerk;
    }
  }

  // Somebody not in the policy at all is denied everything.
  lemma StrangerDenied(p: Permission)
    ensures !CanAccess(Company(), "mallory", p)
  {
    UnknownUserDenied(Company(), "mallory", p);
  }

  // ---- Separation of duties in action (P3) ------------------------------------

  // Alice already holds Requester, so making her an Approver is refused.
  lemma AliceCannotBecomeApprover()
    ensures AssignRole(Company(), Alice, Approver) == Company()
    ensures !CanAccess(AssignRole(Company(), Alice, Approver), Alice, ApproveBilling)
  {
    CompanyIsValid();
    assert Conflicting(Company(), Requester, Approver);
    ConflictingAssignmentRefused(Company(), Alice, Requester, Approver);
    AliceCannotApprovePayments();
  }

  // ---- Revocation in action (P2) ------------------------------------------------

  // Once Bob loses the Approver role he can no longer approve payments ...
  lemma RevokedApproverCannotApprove()
    ensures !CanAccess(RevokeRole(Company(), Bob, Approver), Bob, ApproveBilling)
  {
    CompanyIsValid();
    assert RolesOf(Company(), Bob) == {Employee, Approver};
    RevokingSoleGrantDenies(Company(), Bob, Approver, ApproveBilling);
  }

  // ... but keeps what his remaining role grants.
  lemma RevokedApproverKeepsEmployeeAccess()
    ensures CanAccess(RevokeRole(Company(), Bob, Approver), Bob, ReadHandbook)
  {
    CompanyIsValid();
    assert Employee in RolesOf(RevokeRole(Company(), Bob, Approver), Bob);
  }
}
