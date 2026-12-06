# Project plan

Team **TAG**: Swapnil Jadhavar, Ruchika Bhamre.
Software Verification course, RPTU Kaiserslautern.

## Milestones

| # | Milestone | Deliverable | Status |
|---|---|---|---|
| M0 | Proposal | `README.md` | done |
| M1 | Core model | `State`, `CanAccess`, `Valid`, operations in `src/Rbac.dfy` | done |
| M2 | Invariant preservation (P4) | `requires`/`ensures Valid` on every operation; trace lemmas | done |
| M3 | Default deny (P1) | P1 lemmas; `CheckAccess` loop proved equal to the spec | done |
| M4 | Revocation (P2) | P2 lemmas, including no-escalation over any sequence of revocations | done |
| M5 | Separation of duties (P3) | SoD inside `Valid`; guarded `AssignRole` / `AddConflict` | done |
| M6 | Example policy and demo | `src/Policy.dfy`, `src/Demo.dfy` | done |
| M7 | Faulty implementations | `examples/faulty/FaultyRbac.dfy`, one fault per property | done |
| M8 | Runtime tests and script | `tests/RbacTests.dfy`, `scripts/check.sh` | done |
| M9 | Evaluation and report | Proof effort, verification times, limitations, lessons learned | open |
| M10 | Presentation | Slides and live demo (`scripts/check.sh`) | open |

## Possible extensions (if time allows)

Each extension is independent and can be added without changing the proofs of
P1–P4:

1. **Role hierarchy**: a senior role inherits a junior role's permissions.
   Needs an acyclicity invariant and a transitive-closure function, and a new
   proof that SoD also holds over *inherited* roles.
2. **Dynamic separation of duties**: conflicts that are checked per session
   (which roles a user has activated) instead of per assignment.
3. **Cardinality constraints**: e.g. "at most two users hold Approver".
4. **Refinement**: an imperative, class-based implementation with mutable
   state, proved to refine the functional model in `src/Rbac.dfy`.

## Evaluation plan (M9)

- Count proof obligations and record verification time per file
  (`dafny verify --log-format csv`).
- Record how much manual proof effort was needed: which lemmas Dafny proved
  automatically (empty body) and which needed hints, and why.
- For each faulty implementation, record which check catches it and whether
  the error message points at the actual bug.
- Discuss what the tests found that the proofs did not, and the reverse. We
  expect the answer to be "nothing" for the first, and that is a result too.
