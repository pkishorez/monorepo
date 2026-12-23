---
'@kestack/connect': patch
'@kestack/connect-cloud-server': patch
'@kestack/connect-cloud-ui': patch
'@kestack/connect-contracts': patch
'@kestack/connect-sdk': patch
'@kestack/connect-server': patch
---

**Breaking:** Cloud, the Launcher and the Connect server ask each other in new calls, so all of them update together.

An App on a Computer can be stopped and keeps its files and data, or removed. An App that is updated, or stopped and started again, waits for its last program to end, so two never write the same data.

The Cloud UI is one page with your Computers and your Apps, and a tab for each App. You add an App to your list, or remove it from every Computer at once. It stays connected to every Computer that is online: a change reaches it at once, and you see whether each one, and each App on it, really runs. An App's tab opens the App from the Computer you used last, and pressing the tab again picks another. Apps can now use forms.

Connect checks its own public address every minute, and opens a new tunnel when the old one died.

The Launcher and the Connect server each make one call to Cloud, `CheckIn`, and are told to run or stop. A Computer can be stopped, started again, and removed once stopped. One Update moves everything to the latest version. The Launcher keeps each User's files apart, and `--folder` runs one more, wholly separate Launcher.
