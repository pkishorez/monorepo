---
'@kestack/connect': patch
'@kestack/connect-cloud-server': patch
'@kestack/connect-cloud-ui': patch
'@kestack/connect-contracts': patch
'@kestack/connect-sdk': patch
'@kestack/connect-server': patch
---

**Breaking:** Cloud, the Launcher and the Connect server ask each other in new calls, so all of them update together.

The Launcher and the Connect server each make one call to Cloud, `CheckIn`, and are told to run or stop. A Computer can be stopped, started again, and removed once stopped. One Update moves everything to the latest version. The Launcher keeps each User's files apart, and `--folder` runs one more, wholly separate Launcher.
