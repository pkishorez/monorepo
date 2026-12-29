#!/usr/bin/env bash
set -euo pipefail

case "$STAGE" in
  prod)
    [[ "$GITHUB_REF" == refs/heads/main && "$GITHUB_EVENT_NAME" == push ]]
    exit ;;
  staging)
    [[ "$GITHUB_REF" == refs/heads/main || "$GITHUB_EVENT_NAME" == workflow_dispatch ]]
    exit ;;
  demo)
    [[ "$GITHUB_EVENT_NAME" == workflow_dispatch ]]
    exit ;;
esac

[[ "$STAGE" =~ ^pr[1-9][0-9]*$ ]] || { echo "::error::Invalid stage"; exit 1; }
pr=${STAGE#pr}
if [[ "$GITHUB_EVENT_NAME" == pull_request ]]; then
  [[ -n "$HEAD_SHA" ]]
fi
gh api "repos/$GITHUB_REPOSITORY/pulls/$pr" |
  jq -e --arg head "${HEAD_SHA:-}" '.state == "open" and ($head == "" or .head.sha == $head)'
