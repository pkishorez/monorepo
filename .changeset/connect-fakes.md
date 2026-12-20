---
'@kestack/connect': patch
'@kestack/connect-server': patch
'@kestack/connect-cloud': patch
'@kestack/connect-ui': patch
---

The Connect UI's fake runs the real Cloud, Launcher and Connect server in the page, over a fake network, and its Scenes play the whole of Connect: signing in on the Computer and in the UI, Connect crashing and starting again, the Computer or Cloud going away, a slow network, and every start breaking. The Launcher's and the Connect server's own fakes and Scenes are gone; each program runs without Node.
