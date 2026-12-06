// =============================================================================
// Demo.dfy -- an illustrative application: run the example company policy
// through a short scenario and print every access decision.
//
//   dafny run src/Demo.dfy
//
// Every call below goes through verified operations, so Dafny has already
// proved that each intermediate state is Valid before the program runs.
// =============================================================================

include "Policy.dfy"

module Demo {
  import opened Rbac
  import opened Policy

  function ActionName(a: Action): string {
    match a
    case Read    => "Read"
    case Write   => "Write"
    case Execute => "Execute"
    case Approve => "Approve"
  }

  method Show(s: State, u: User, p: Permission) {
    var allowed := CheckAccess(s, u, p);
    print "  ", u, " -> ", ActionName(p.action), " ", p.resource, ": ",
          if allowed then "ALLOW" else "DENY", "\n";
  }

  method ShowRoles(s: State, u: User, r: Role) {
    print "  ", u, " holds ", r, ": ", r in RolesOf(s, u), "\n";
  }

  method Main() {
    CompanyIsValid();
    var s := Company();

    print "== 1. Initial company policy ==\n";
    Show(s, Alice, SubmitBilling);
    Show(s, Alice, ApproveBilling);
    Show(s, Bob, ApproveBilling);
    Show(s, Carol, ReadPayroll);
    Show(s, Carol, WritePayroll);
    Show(s, Dave, WritePayroll);
    Show(s, "mallory", ReadHandbook);

    print "\n== 2. Try to make Alice (a Requester) an Approver ==\n";
    var before := s;
    s := AssignRole(s, Alice, Approver);
    print "  assignment ", if s == before then "REFUSED (separation of duties)" else "accepted", "\n";
    ShowRoles(s, Alice, Approver);
    Show(s, Alice, ApproveBilling);

    print "\n== 3. Revoke Bob's Approver role ==\n";
    s := RevokeRole(s, Bob, Approver);
    ShowRoles(s, Bob, Approver);
    Show(s, Bob, ApproveBilling);
    Show(s, Bob, ReadHandbook);

    print "\n== 4. Make Carol the new Approver ==\n";
    s := AssignRole(s, Carol, Approver);
    ShowRoles(s, Carol, Approver);
    Show(s, Carol, ApproveBilling);

    print "\n== 5. Grant Execute on billing to a new Operator role, give it to Dave ==\n";
    s := AddRole(s, "Operator");
    s := GrantPermission(s, "Operator", RunBilling);
    s := AssignRole(s, Dave, "Operator");
    Show(s, Dave, RunBilling);
    Show(s, Alice, RunBilling);

    print "\n== 6. Delete the Operator role ==\n";
    s := DeleteRole(s, "Operator");
    Show(s, Dave, RunBilling);

    print "\n== 7. Revoke Read on payroll from the Auditor role ==\n";
    s := RevokePermission(s, Auditor, ReadPayroll);
    Show(s, Carol, ReadPayroll);
    Show(s, Dave, ReadPayroll);

    print "\nFinal state satisfies Valid: ", Valid(s), "\n";
  }
}
