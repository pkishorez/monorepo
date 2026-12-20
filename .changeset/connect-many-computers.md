---
'@kestack/connect': patch
'@kestack/connect-ui': patch
'@kestack/rpc-toolkit': patch
---

The Connect UI's fake world runs two Computers, each with its own Launcher, folder, sign-in and Connect server, and its Scenes play Ada signed in on both and one going away. The Launcher's fake `connectProcess` gives the Connect server only the services named in `gives`, as a computer gives a process only its network; rpc-toolkit's fake `netServices` are those services on the fake network.
