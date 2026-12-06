# Limitations

What the proofs do **not** guarantee, and where the model deliberately
simplifies.

## Out of scope by design

- **Authentication.** The model takes the user's identity as given. If an
  attacker can claim to be `bob`, they get Bob's access.
- **Networking.** No requests, sessions or transport security are modelled.
- **Persistence.** The state lives in memory. Nothing is proved about storing
  or reloading it.
- **Concurrency.** Operations are applied one at a time to an immutable
  `State`. Nothing is proved about concurrent updates, or about a check racing
  with a revocation (time-of-check to time-of-use).

## Simplifications in the model

- **Flat roles.** There is no role hierarchy and no permission inheritance.
- **Static separation of duties only.** Conflicts are checked when a role is
  *assigned*, not when it is *used*. Dynamic SoD (per session, per
  transaction) is not modelled.
- **Pairwise conflicts only.** Constraints such as "at most two of these three
  roles" or "at most N holders of a role" cannot be expressed.
- **Positive permissions only.** There are no explicit deny rules, wildcards
  (`file:*`) or resource hierarchies. A permission matches only itself.
- **Identifiers are strings.** Users, roles and resources are compared by exact
  string equality. Normalisation (case, whitespace, Unicode) is the caller's
  job.
- **Users are implicit.** There is no "delete user" operation. A user with no
  roles is indistinguishable from an unknown one, and both are denied
  everything.
- **Silent refusals.** An operation whose guard fails returns the state
  unchanged instead of returning an error code. A caller that needs to know
  can compare the states (as the demo does) or check `CanAssign` /
  `CanAddConflict` first.

## Trust assumptions

The guarantees hold only if the following are correct; they form the trusted
computing base:

- **The specification.** A proof shows that the code meets the spec. It cannot
  show that the spec says what we meant. We reduce this risk by stating
  properties several ways (general lemmas, concrete lemmas about the example
  policy, runtime tests) and by checking that realistic bugs are rejected
  (`examples/faulty/`).
- **Dafny and Z3.** We trust the verifier, its encoding into Z3, and Z3.
- **The compiler and runtime.** `dafny run` and `dafny test` compile to C# and
  run on .NET. The compiled code is not itself verified.
- **Code outside the model.** Anything that calls these operations, or stores
  their results, is outside the proof.

## Verification-specific notes

- The concrete policy (`src/Policy.dfy`) is proved valid by the verifier
  reasoning over literal maps and strings. This scales to small examples only.
  A policy with hundreds of roles would be checked at runtime with the
  compiled `Valid` predicate instead.
- A few proofs (`AssignRole`, `SoDFrame`, the revocation lemmas) need explicit
  witnesses or case splits because Z3 does not instantiate the quantifiers on
  its own. These hints are part of the evidence of manual proof effort that we
  report in the evaluation.
- Results were obtained with Dafny 4.11.0. Other versions may need small changes
  to the proof hints.
