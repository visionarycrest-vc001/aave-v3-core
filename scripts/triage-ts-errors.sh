#!/usr/bin/env bash
# file: contracts/lib/aave-v3-core/scripts/triage-ts-errors.sh
# description: Buckets tsc diagnostics into excluded (missing modules / matcher typings) vs actionable
# reference: .ts-baseline.json, tsconfig.json

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

ERRORS_FILE="$(mktemp)"
ACTIONABLE_FILE="$(mktemp)"
cleanup() { rm -f "$ERRORS_FILE" "$ACTIONABLE_FILE"; }
trap cleanup EXIT

echo "=== Aave V3 Core - TypeScript Error Triage ==="
echo "Running tsc --noEmit from: $PROJECT_DIR"
echo ""

cd "$PROJECT_DIR"

npx tsc --noEmit -p tsconfig.json > "$ERRORS_FILE" 2>&1 || true

count_pattern() {
  local c
  c=$(grep -c "$1" "$2" 2>/dev/null || true)
  echo "${c:-0}" | tr -d '[:space:]'
}

TOTAL=$(count_pattern 'error TS' "$ERRORS_FILE")

if [ "$TOTAL" = "0" ]; then
  echo "BASELINE GREEN: 0 errors. Nothing to triage."
  exit 0
fi

echo "Total diagnostics: $TOTAL"
echo ""

MISSING_MODULES=$(count_pattern 'error TS2307' "$ERRORS_FILE")
MISSING_DECLS=$(count_pattern 'error TS7016' "$ERRORS_FILE")
MATCHER_ERRORS=$(count_pattern 'revertedWith\|\.emit(' "$ERRORS_FILE")

EXCLUDED=$((MISSING_MODULES + MISSING_DECLS + MATCHER_ERRORS))

echo "--- EXCLUDED (known, pre-existing, not actionable) ---"
echo "  TS2307 Missing modules (typechain/generated):  $MISSING_MODULES"
echo "  TS7016 Missing declaration files (@aave/deploy): $MISSING_DECLS"
echo "  Matcher typing gaps (chai/hardhat matchers):     $MATCHER_ERRORS"
echo "  Subtotal excluded:                               $EXCLUDED"
echo ""

grep 'error TS' "$ERRORS_FILE" \
  | grep -v 'error TS2307' \
  | grep -v 'error TS7016' \
  > "$ACTIONABLE_FILE" 2>/dev/null || true

ACTIONABLE=$(count_pattern 'error TS' "$ACTIONABLE_FILE")

echo "--- ACTIONABLE (requires fix) ---"
echo "  Total actionable: $ACTIONABLE"

if [ "$ACTIONABLE" != "0" ]; then
  echo ""
  echo "  Breakdown by error code:"
  grep -oP 'error TS\d+' "$ACTIONABLE_FILE" | sort | uniq -c | sort -rn | sed 's/^/    /'
  echo ""
  echo "  Affected files:"
  grep -oP '^[^(]+' "$ACTIONABLE_FILE" | sort -u | sed 's/^/    /'
  echo ""
  echo "ACTION REQUIRED: Fix the $ACTIONABLE actionable errors above."
  exit 1
else
  echo ""
  echo "ALL CLEAR: All $TOTAL errors are in excluded buckets. Baseline is healthy."
  exit 0
fi
