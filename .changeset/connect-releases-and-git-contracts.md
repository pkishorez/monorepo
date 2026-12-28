---
'@kestack/connect-cloud': patch
'@kestack/connect-cloud-server': patch
'@kestack/connect-cloud-ui': patch
'@kestack/connect-contracts': patch
'@kestack/connect-releases': patch
---

`@kestack/connect-releases` keeps every release of Connect and its Apps in R2, each file named by its SHA-256, and never deletes or overwrites one. `history.json` beside them says which commit each offered release was built from, and when. Every pull request gets a preview of Connect, and `main` updates staging. Both read what they did not build from production.
