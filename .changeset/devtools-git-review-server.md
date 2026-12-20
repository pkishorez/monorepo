---
'@kestack/devtools': patch
---

The server reads each project's open pull requests from GitHub, with the first gh account that can read the repository. It also reads a project's git: its worktrees' uncommitted changes, its branches and what each grew from, the commits on a branch, and the files and patches of a pull request, a worktree or two points compared. It only reads, and never writes to GitHub.
