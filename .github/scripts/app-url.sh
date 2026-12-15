#!/usr/bin/env bash
# The address $STAGE serves an app at, as `Site` in @kestack/web-platform
# gives it.
set -euo pipefail

case "$STAGE" in
  prod) echo "https://$1.kishore.app" ;;
  staging) echo "https://$1.kestack.dev" ;;
  *) echo "https://$STAGE-$1.kestack.dev" ;;
esac
