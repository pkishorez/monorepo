#!/usr/bin/env bash
set -euo pipefail

app=$1
case "$STAGE" in
  prod)
    [[ "$GITHUB_REF" == refs/heads/main && "$GITHUB_EVENT_NAME" == push ]]
    exit ;;
  staging)
    [[ "$GITHUB_REF" == refs/heads/main || "$GITHUB_EVENT_NAME" == workflow_dispatch ]]
    exit ;;
  demo)
    [[ "$GITHUB_EVENT_NAME" == workflow_dispatch || "$GITHUB_REF" == refs/heads/feat/connect-v2 ]]
    exit ;;
esac

[[ "$STAGE" =~ ^pr[1-9][0-9]*$ ]] || { echo "::error::Invalid stage"; exit 1; }
pr=${STAGE#pr}
if [[ "$GITHUB_EVENT_NAME" == pull_request ]]; then
  [[ -n "$HEAD_SHA" ]]
fi
# Register for cleanup first. If the PR closed before the label landed,
# the following read stops the deploy. Later closes share the stage lock.
if [[ "$app" != packages ]]; then
  gh api -X POST "repos/$GITHUB_REPOSITORY/issues/$pr/labels" -f "labels[]=preview:$app" --silent
fi
gh api "repos/$GITHUB_REPOSITORY/pulls/$pr" |
  jq -e --arg head "${HEAD_SHA:-}" '.state == "open" and ($head == "" or .head.sha == $head)'
