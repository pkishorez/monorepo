# Hub

The Hub, `src/`, is Cloud's screens: Computers, a tab per Plugin and Settings, laid out in [DESIGN.md](DESIGN.md). Its root Actor is `src/actor-device/` and its edges are the Services in `src/services/`. The Worker's words (Computer, Heartbeat, Live line, Bundle, Plugin list and the rest) are in [../cloud/CONTEXT.md](../cloud/CONTEXT.md); Connect's in [../CONTEXT.md](../CONTEXT.md).

## Language

**App**:
What the Hub's screens call a Plugin, for the User. Code, the CLI and these docs say Plugin.
_Avoid_: Plugin (on screen), extension

**Listing**:
One account's Computers, each with the apps on it and the Version each runs, and its Plugin list with where each Plugin is from: one Single of `@kestack/replica-toolkit`, kept in this browser. It is fetched only for the Active Account while it is verified and the browser is online; otherwise the Hub shows the last one kept, under the stale banner. The Device deletes it, with everything else kept under the account, such as its last tab, once that account is no longer signed in here.
_Avoid_: cache, snapshot

**App frame**:
The frame a Plugin tab draws its page in, marked `data-app-frame="<plugin>/<account>"`. On the web it is `sandbox="allow-scripts"` over a page the Hub builds from the Plugin's Bundle, so it has no origin of its own, no cookies and no network; on the phone it is the Installed page. Either way it reaches the Hub only through one `MessagePort` speaking the Host contract, and the Hub answers it only for that Plugin and Account.
_Avoid_: door, plugin subdomain, iframe origin

**Relay**:
What the Hub does with a frame's calls, file reads and links: it checks the Computer is the Account's and runs this Plugin, then forwards them to Cloud under `/p/<plugin>/…`, signed as the Account. A frame never names a path itself.
_Avoid_: proxy, forward (that is the Worker's word)

**Installed page**:
On the phone, a Plugin UI the Hub had the phone app download before it frames
it, one per Plugin: its Version and when it was installed. A Plugin tab shows
"Downloading" until it is there, and installs the next Version by itself when
a Computer takes one. At most three Plugin frames stay mounted.
_Avoid_: cached page, offline copy

**Kept on this device**:
What the Hub keeps in this browser, measured for Settings' Device tab: `connect:device` (who is signed in, and the last) and, as one figure each, what is kept under an account in `replica/connect/…` (its Listing, its last tab, the permissions it accepted, and what its Computers last answered about agents), beside the browser's estimate and whether it keeps them for good. Clearing it deletes all of that for every account and reloads; `connect:device` stays. Each app's own data is cleared from its own About.
_Avoid_: cache size, quota
