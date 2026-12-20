---
'@kestack/devtools': patch
---

A pull request's review sends a verdict to GitHub, and every screen sees review progress as soon as it changes.

- The review page of a pull request has a **Review** button. It turns primary once every changed file is reviewed and no review was sent yet, and a line under the header says "You reviewed all N files." with **Approve or comment**. "Viewed, next" is no longer primary then.
- **Review** opens a dialog: Approve, Request changes or Comment, and a comment, needed for the last two. ⌘↵ or Ctrl+Enter sends. On your own pull request only Comment can be chosen.
- Sending waits for GitHub, the button showing a spinner at its own width. A refusal shows GitHub's reason and **Retry**, the comment kept. The comment is also kept when the dialog closes.
- The header, Home and the Project's pull requests say "You approved", "You requested changes" or "You commented", read from GitHub's latest reviews in the same `gh pr list` call.
- The server has a `SubmitReview` RPC that runs `gh pr review` as the project's account, the comment on stdin.
- Marking a file reviewed now updates Home and the Project's pull requests without a reload.
