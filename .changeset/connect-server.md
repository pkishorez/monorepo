---
'@kestack/connect-server': patch
---

**Minor**

- The first release to production: the Connect server runs on a User's Computer, reachable through a free Cloudflare tunnel, which it opens anew when the old one died.
- It runs the Apps chosen for the Computer: it downloads each one, starts it, starts it again when it ends, and updates, stops or removes it on its own. A stopped App keeps its data.
- Local Apps: an App of your own, in a folder on the Computer, is built there and runs beside the others. **Reload** builds it again while the last good build keeps running.
- An agent makes Apps: `add_app` writes a new one in Connect's own `sources/` folder and runs it once you say yes, `reload_app` builds it after each change and gives the errors back, and `local_apps` lists them. A new one is written with the SDK that the `connect-app` command on the Computer is from.
- The Assistant: Claude or Codex on the Computer does what is asked in a chat, also while Connect is closed, and uses the Apps on all your Computers. It asks before it deletes anything in an App. Each chat keeps its own model, thinking and speed, Codex its web search too, and an App you switch off for a chat is hidden from it. What you say while it works reaches it at its next step, and one Stop ends all of it. Every word is kept before anyone sees it, so a chat survives a crash.
- The Assistant does things by itself at a time, once when a Computer that was asleep wakes, and goes on when the chat it was asked in is removed. It remembers what it is told, for every chat on that Computer.
- Each Computer keeps its own Claude, Codex and Antigravity accounts, each with a name, a home folder, a model and how much it thinks. It says what is left of their usage, and signs in to one with a link and a code, which it never keeps.
- One address, `/mcp`, gives an AI the tools of every App that runs on the Computer, and the pages of the cards they draw.
- It tells its address only once the name exists, so your devices reach it at the first try after a restart.
- An App that can’t be downloaded says why while the Computer goes on trying, and so does an update, while the old one keeps running.
