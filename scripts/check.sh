#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# check.sh -- run every check in the project.
#
#   1. Verify the model, the example policy, the demo and the tests.
#   2. Confirm the verifier REJECTS every faulty implementation, at exactly the
#      lines marked "EXPECTED-ERROR" in examples/faulty/FaultyRbac.dfy.
#   3. Compile and run the runtime tests.
#   4. Compile and run the demo application.
#
# Usage:  scripts/check.sh            (from anywhere inside the repository)
# Needs:  dafny 4.x on PATH (and Z3, which the release zips bundle), plus the
#         .NET 8 SDK for steps 3 and 4.
# -----------------------------------------------------------------------------
set -uo pipefail

cd "$(dirname "$0")/.."

DAFNY="${DAFNY:-dafny}"
FAULTY="examples/faulty/FaultyRbac.dfy"
VERIFIED=(src/Rbac.dfy src/Policy.dfy src/Demo.dfy tests/RbacTests.dfy)

failures=0
step() { printf '\n==> %s\n' "$*"; }
ok()   { printf '    PASS: %s\n' "$*"; }
bad()  { printf '    FAIL: %s\n' "$*"; failures=$((failures + 1)); }

if ! command -v "$DAFNY" >/dev/null 2>&1; then
  echo "dafny not found on PATH (set DAFNY=/path/to/dafny to override)" >&2
  exit 2
fi
echo "Using $("$DAFNY" --version 2>/dev/null | head -n1)"

# 1 ---------------------------------------------------------------------------
step "1/4 Verifying ${VERIFIED[*]}"
if out=$("$DAFNY" verify "${VERIFIED[@]}" 2>&1); then
  ok "$(grep 'verifier finished' <<<"$out")"
else
  echo "$out"
  bad "verification of the correct code failed"
fi

# 2 ---------------------------------------------------------------------------
step "2/4 Checking that $FAULTY is rejected"
out=$("$DAFNY" verify "$FAULTY" 2>&1)
status=$?
if [ "$status" -eq 0 ]; then
  bad "the faulty implementations were ACCEPTED by the verifier"
else
  reported=$(grep -E "^${FAULTY}\([0-9]+,[0-9]+\): Error" <<<"$out" \
             | sed -E 's/^[^(]*\(([0-9]+),.*/\1/' | sort -n | uniq)
  expected=$(grep -n '// EXPECTED-ERROR' "$FAULTY" | cut -d: -f1 | sort -n)
  if [ "$reported" = "$expected" ]; then
    ok "rejected with $(wc -l <<<"$expected" | tr -d ' ') errors, each at an EXPECTED-ERROR line"
  else
    echo "$out"
    echo "    expected error lines: $(tr '\n' ' ' <<<"$expected")"
    echo "    reported error lines: $(tr '\n' ' ' <<<"$reported")"
    bad "faulty code was rejected, but not at exactly the expected lines"
  fi
fi

# 3 ---------------------------------------------------------------------------
step "3/4 Running tests/RbacTests.dfy"
if out=$("$DAFNY" test --no-verify tests/RbacTests.dfy 2>&1); then
  ok "$(grep -c ': PASSED' <<<"$out") tests passed"
else
  echo "$out"
  bad "runtime tests failed"
fi

# 4 ---------------------------------------------------------------------------
step "4/4 Running src/Demo.dfy"
if out=$("$DAFNY" run --no-verify src/Demo.dfy 2>&1); then
  sed 's/^/    | /' <<<"$out"
  ok "demo ran"
else
  echo "$out"
  bad "demo failed"
fi

echo
if [ "$failures" -eq 0 ]; then
  echo "All checks passed."
else
  echo "$failures check(s) failed."
  exit 1
fi
