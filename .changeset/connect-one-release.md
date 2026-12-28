---
'@kestack/auth-toolkit': patch
'@kestack/connect': patch
'@kestack/connect-app-library': patch
'@kestack/connect-app-todos': patch
'@kestack/connect-cloud': patch
'@kestack/connect-cloud-server': patch
'@kestack/connect-cloud-ui': patch
'@kestack/connect-contracts': patch
'@kestack/connect-releases': patch
'@kestack/connect-sdk': patch
'@kestack/connect-server': patch
'@kestack/connect-ui': patch
'@kestack/kabuki': patch
'@kestack/replica-toolkit': patch
---

**Breaking:** Connect and its Apps are one release, so the Launcher, the Connect server, the screens and every App must be updated together once. What an older Connect saved in Cloud is ignored.

Connect and each App are updated on their own, on all your Computers: an App from that App, and Connect from Connect. **Update** says first what will restart, and only what changed restarts. An App made for a newer Connect waits until Connect is updated, and an App you add is the newest. A deploy restarts nothing by itself.

Connect's screens are a package of their own, `@kestack/connect-ui`, released with the Connect server they talk to. The Cloud UI signs you in, keeps your accounts, downloads those screens, checks them and shows them, offline too.

A first Computer opens Connect: until one signs in, the page only says how to connect it. After an update the page reloads into the new screens, on your other devices too.

Signing out leaves nothing of the account on the device, and neither does a sign-in that expired. An App that is on no Computer, or a removed Computer, leaves nothing there either.

Each App is added to and removed from one Computer at a time.

An App's manifest has no version and no `needs`: `connect-app build` writes the number of the Connect it was built with. Whatever was built for Connect keeps working, as a contract's calls are only ever added or deprecated.

`signedElsewhere` in `@kestack/auth-toolkit/client` is for a program whose guarded calls another program signs and sends.

An app given `startsFresh` in Kabuki's `View.app` starts from init at each mount, and leaves the Snapshot of the last app with its name.

Every call of `ReplicaRpc.group` may fail, so whoever answers it can refuse any of them.
