#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "$0")/../../../../../platform/cli-platform/scripts/linux/computer.sh"

start_computer_with apps/connect/launcher \
  --filter '@kestack/connect...' --filter '@kestack/connect-cloud...' \
  --filter '@kestack/connect-server...'

echo '== The tests'
as_ada pnpm test
as_ada pnpm test:e2e

echo '== All good on Linux'
