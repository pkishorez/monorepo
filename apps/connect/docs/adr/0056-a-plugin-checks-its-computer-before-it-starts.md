# A Plugin checks its Computer before it starts, and can be reloaded from the Browser

> **Status:** partly replaced by [ADR 0057](./0057-every-app-gets-one-page-from-the-kit.md). The kit shows one message, for one Computer, and lists each with its reason and Reload in the drawer.

A Plugin may need something its package does not bring: Video needs `yt-dlp`
and `ffmpeg`, Bot needs Claude Code. Until now it started anyway and failed
later, and the Hub cut the reason short. A Plugin that failed stayed so until
someone restarted it at the Computer.

**A Plugin server says what to check, and nothing more.** `Plugin.server(def,
{ checks, … })` takes an array of Effects, each giving `true` or what the User
should do about it. There is no declared list of needs, no kinds, and no
optional ones: every check must pass, and a tool a Plugin can do without is
the Plugin's own business. `Plugin.hasProgram(program, message)` is the one
helper.

**The CLI runs them, and never reads them.** The build writes `checks: true`
in `plugin.json`. The Runner then runs `server.mjs --checks` in the place the
Plugin would run, without its data, token or Credential, and reads one JSON
array of messages from the last line. One path serves every time they run:

- Before a start, before any Plugin data is touched. A message makes the
  Plugin Failed with all of them.
- Every minute while it is Failed for that reason, so installing the tool is
  enough. Docker not running is treated the same way.
- Before an update is taken. The Version that runs keeps running, and the
  update line says what the new one misses. A held one is checked again at
  most once a minute.

**A Plugin says where it can run.** `Plugin.define({ runs })` is `process`,
`docker` or both, the default. Docker is used when it is all a Plugin allows.
One that runs only as a process is Failed where the User picked Docker, and
never moved out of it by itself. An update like that is held.

**A crash is tried again** after 1, 5 and 30 seconds, then the Plugin is
Failed. Ten steady minutes forget earlier crashes.

**Restart is a new door on the Forward.** `POST /c/<computer>/restart` on the
Plugin door, and `Reload` in the Hub's API, both end as one signed `POST
/plugins/<plugin>/restart` to the CLI, which starts the Plugin fresh, checks
first. It is the same line (ADR 0041), so nothing new can reach a Computer.
`mayCall` has a row for it: You may restart any Plugin, and a Plugin only
itself.

**The Browser shows the error only when nothing works.** The Session and the
Hub's list carry each Computer's Status. While one Computer has the Plugin
Ready, or one is offline, the app opens as it did. When it failed on every one,
the Hub's tab and the kit's own page list each Computer with its full reason
and a Reload button. No Plugin writes that screen.

## What this changes

- Everything is additive. An older CLI ignores `checks` and `runs`, an older
  Plugin has neither, and an older Cloud sends no Status, which the kit reads
  as working. A Computer whose CLI has no restart door answers 401, and the
  Browser says to update Connect there.
- Video no longer starts on a Computer without its tools, so the videos kept
  there are out of reach until they are installed. A Computer that already
  runs Video keeps the Version it has.
- The checks of a Plugin run its code on the Computer, as starting it does.
