# Hub

The Hub, `src/`, is Cloud's screens: Computers, a tab per Plugin and Settings, laid out in [DESIGN.md](DESIGN.md). Its root Actor is `src/actor-device/` and its edges are the Services in `src/services/`. The Worker's words (Computer, Heartbeat, Live line, Plugin door, Plugin list and the rest) are in [../cloud/CONTEXT.md](../cloud/CONTEXT.md); Connect's in [../CONTEXT.md](../CONTEXT.md).

## Language

**App**:
What the Hub's screens call a Plugin, for the User. Code, the CLI and these docs say Plugin.
_Avoid_: Plugin (on screen), extension

**Back**:
The `?back=<url>` a signed-out Plugin door sends the User to the Hub with. Once signed in, the Hub goes there only when it is a Plugin door of the Hub's own zone and stage, same scheme and port, with no user or password; anything else is ignored, never followed.
_Avoid_: redirect, return URL, next

**Listing**:
What the Hub keeps of one account in this browser, a Replica under `connect:replica`: its Computers, each with the apps on it and the Version each runs, its Plugin list with where each Plugin is from, and the tab it last left open. It is fetched only for the Active Account while it is verified and the browser is online; otherwise the Hub shows the last one kept, under the stale banner. The Device deletes an account's Listing once that account is no longer signed in here.
_Avoid_: cache, snapshot

**Known door**:
A Plugin door an account opened from this Hub, kept in `connect:doors` with the Plans it is still owed. The Hub sends a door a Plan only from a fresh Listing, never offline, and names in it only the accounts that opened that door. A door told to keep no account is forgotten.
_Avoid_: visited plugin, door list

**Installed page**:
On the phone, a Plugin UI the Hub had the phone app download before it frames
it, one per Plugin: its Version and when it was installed. A Plugin tab shows
"Downloading" until it is there, and installs the next Version by itself when
a Computer takes one. At most three Plugin frames stay mounted.
_Avoid_: cached page, offline copy

**Kept on this device**:
What the Hub keeps in this browser, measured for Settings' Device tab: `connect:device` (who is signed in, and the last), `connect:doors` (the Known doors) and each account's Listing, beside the browser's estimate and whether it keeps them for good. Clearing it deletes every Listing and reloads; `connect:device` and `connect:doors` stay, so a later sign-out still tidies each app. Each app's own data is cleared from its own About.
_Avoid_: cache size, quota
