#!/usr/bin/env bash
# Runs JetBrains Junie CLI (headless) on this repo. Needs a Junie API token from https://junie.jetbrains.com/cli
#   JUNIE_API_KEY=... ./scripts/junie_review.sh
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
: "${JUNIE_API_KEY:?set JUNIE_API_KEY (token from junie.jetbrains.com/cli)}"
cd "$(dirname "$0")/.."
junie --auth="$JUNIE_API_KEY" --trust-project --log-prompt-usage \
  "Review src/draft.js and src/scout.js for bugs and edge cases in Fearless Draft handling (soft/hard/none modes, side swaps, changing a past result, empty bans). Add or fix tests in tests/ for every problem you find, keep the code dependency-free, and run npm test. Do not add invented data."
