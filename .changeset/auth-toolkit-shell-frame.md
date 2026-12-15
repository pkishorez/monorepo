---
'@kestack/auth-toolkit': patch
'auth-worker': patch
---

The App Shell paints the page's frame, the Brand and its placeholder before any code runs: the Auth Worker puts the Brand in the Shell, and the page's Pages API read starts from the Shell's head.
