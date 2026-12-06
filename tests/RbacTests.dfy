// =============================================================================
// RbacTests.dfy -- runtime tests for the RBAC model.
//
//   dafny test tests/RbacTests.dfy
//
// The lemmas in src/ already prove P1-P4 for *all* states. These tests are a
// complementary check: they run the compiled code on concrete scenarios and
// confirm that the executable behaviour (CheckAccess, the operations, the
// compiled Valid predicate) matches what the specification says.
// =============================================================================

include "../src/Policy.dfy"

module RbacTests {
  import opened Rbac
  import opened Policy

  // --- P1: default deny -------------------------------------------------------

  method {:test} EmptySystemDeniesEverything() {
    var s := Init();
    var a := CheckAccess(s, Alice, ReadHandbook);
    expect !a, "empty system must deny";
    expect Valid(s);
  }

  method {:test} UnknownUserIsDenied() {
    CompanyIsValid();
    var a := CheckAccess(Company(), "mallory", ReadHandbook);
    expect !a, "unknown user must be denied";
  }

  method {:test} AccessOnlyThroughAGrantingRole() {
    CompanyIsValid();
    var s := Company();
    var a1 := CheckAccess(s, Alice, SubmitBilling);
    var a2 := CheckAccess(s, Alice, ApproveBilling);
    var a3 := CheckAccess(s, Carol, WritePayroll);
    var a4 := CheckAccess(s, Dave, WritePayroll);
    expect a1, "Requester grants submit";
    expect !a2, "no role of alice grants approve";
    expect !a3, "Auditor does not grant write";
    expect a4, "PayrollClerk grants write";
  }

  method {:test} RoleWithoutPermissionsGrantsNothing() {
    CompanyIsValid();
    var s := AddRole(Company(), "Intern");
    s := AssignRole(s, "erin", "Intern");
    expect "Intern" in RolesOf(s, "erin");
    var a := CheckAccess(s, "erin", ReadHandbook);
    expect !a, "a role with no permissions grants nothing";
  }

  method {:test} CheckAccessAgreesWithSpec() {
    CompanyIsValid();
    var s := Company();
    var users := [Alice, Bob, Carol, Dave, "mallory"];
    var perms := [ReadHandbook, ReadPayroll, WritePayroll, ReadBilling,
                  SubmitBilling, ApproveBilling, RunBilling];
    for i := 0 to |users| {
      for j := 0 to |perms| {
        var a := CheckAccess(s, users[i], perms[j]);
        expect a == CanAccess(s, users[i], perms[j]);
      }
    }
  }

  // --- P2: revocation -------------------------------------------------------

  method {:test} RevokedRoleGrantsNothing() {
    CompanyIsValid();
    var s := RevokeRole(Company(), Bob, Approver);
    expect Approver !in RolesOf(s, Bob);
    var a1 := CheckAccess(s, Bob, ApproveBilling);
    var a2 := CheckAccess(s, Bob, ReadHandbook);
    expect !a1, "revoked role must not grant approve";
    expect a2, "other roles are unaffected";
  }

  method {:test} RevokingAnUnheldRoleChangesNothing() {
    CompanyIsValid();
    var s := RevokeRole(Company(), Alice, Auditor);
    expect s == Company();
  }

  method {:test} RevokedPermissionIsGone() {
    CompanyIsValid();
    var s := RevokePermission(Company(), Auditor, ReadPayroll);
    var a1 := CheckAccess(s, Carol, ReadPayroll);
    var a2 := CheckAccess(s, Dave, ReadPayroll);
    expect !a1, "Auditor no longer grants read on payroll";
    expect a2, "PayrollClerk still grants it";
  }

  method {:test} DeletedRoleDisappearsEverywhere() {
    CompanyIsValid();
    var s := DeleteRole(Company(), Requester);
    expect Requester !in s.rolePerms;
    expect Requester !in RolesOf(s, Alice);
    expect forall c | c in s.conflicts :: c.0 != Requester && c.1 != Requester;
    var a := CheckAccess(s, Alice, SubmitBilling);
    expect !a;
    expect Valid(s);
  }

  method {:test} RevocationNeverEscalates() {
    CompanyIsValid();
    var s0 := Company();
    var s1 := RevokeRole(s0, Bob, Approver);
    var s2 := RevokePermission(s1, Auditor, ReadBilling);
    var s3 := DeleteRole(s2, PayrollClerk);
    var users := [Alice, Bob, Carol, Dave];
    var perms := [ReadHandbook, ReadPayroll, WritePayroll, ReadBilling,
                  SubmitBilling, ApproveBilling, RunBilling];
    for i := 0 to |users| {
      for j := 0 to |perms| {
        expect CanAccess(s3, users[i], perms[j]) ==> CanAccess(s0, users[i], perms[j]);
      }
    }
  }

  // --- P3: separation of duties ---------------------------------------------

  method {:test} ConflictingAssignmentIsRefused() {
    CompanyIsValid();
    var s := AssignRole(Company(), Alice, Approver);
    expect s == Company(), "Requester + Approver must be refused";
    s := AssignRole(Company(), Dave, Auditor);
    expect s == Company(), "PayrollClerk + Auditor must be refused";
  }

  method {:test} ConflictIsSymmetric() {
    CompanyIsValid();
    // Bob holds Approver; the conflict was declared as (Requester, Approver).
    var s := AssignRole(Company(), Bob, Requester);
    expect s == Company();
  }

  method {:test} NonConflictingAssignmentIsAccepted() {
    CompanyIsValid();
    var s := AssignRole(Company(), Carol, Approver);
    expect Approver in RolesOf(s, Carol);
    expect Valid(s);
  }

  method {:test} ConflictAlreadyViolatedIsRefused() {
    CompanyIsValid();
    // Bob holds Employee and Approver; declaring them conflicting would make
    // the current state invalid, so the request is refused.
    var s := AddConflict(Company(), Employee, Approver);
    expect s == Company();
    // A role cannot conflict with itself.
    s := AddConflict(Company(), Auditor, Auditor);
    expect s == Company();
  }

  method {:test} AssigningAnUnknownRoleIsRefused() {
    CompanyIsValid();
    var s := AssignRole(Company(), Alice, "SuperUser");
    expect s == Company();
  }

  // --- P4: invariant preservation -------------------------------------------

  method {:test} CompanyPolicyIsValid() {
    expect Valid(Company());
  }

  method {:test} LongTraceStaysValid() {
    var ops := [
      AddRoleOp("A"), AddRoleOp("B"), AddRoleOp("C"),
      GrantOp("A", Perm(Read, "file:x")), GrantOp("B", Perm(Approve, "file:x")),
      AddConflictOp("A", "B"),
      AssignOp("u", "A"), AssignOp("u", "B"),        // second one refused
      AssignOp("v", "B"), AssignOp("v", "C"),
      AddConflictOp("B", "C"),                       // refused: v holds both
      RevokeOp("v", "C"), AddConflictOp("B", "C"),   // now accepted
      AssignOp("v", "C"),                            // refused
      DeleteRoleOp("A"), AssignOp("u", "B"),         // conflict gone: accepted
      RevokePermOp("B", Perm(Approve, "file:x"))
    ];
    var s := ApplyAll(Init(), ops);
    expect Valid(s);
    expect RolesOf(s, "u") == {"B"};
    expect RolesOf(s, "v") == {"B"};
    expect ("B", "C") in s.conflicts;
    expect PermsOf(s, "B") == {};
    var a := CheckAccess(s, "u", Perm(Approve, "file:x"));
    expect !a;
  }
}
