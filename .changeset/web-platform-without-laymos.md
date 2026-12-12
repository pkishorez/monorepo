---
'@kestack/web-platform': patch
---

The diff, git-changes and source-explorer viewers no longer need `laymos`.

**Patch**

- `laymos` is no longer an optional peer. The file diff, branch and change types those viewers read now live in web-platform, with the same shape.
