---
'@kestack/connect-server': patch
---

**Minor**

- The first release to production: the Connect server runs on a User's Computer, reachable through a free Cloudflare tunnel, which it opens anew when the old one died.
- It runs the Apps chosen for the Computer: it downloads each one, starts it, starts it again when it ends, and updates, stops or removes it on its own. A stopped App keeps its data.
- Local Apps: an App of your own, in a folder on the Computer, is built there and runs beside the others. **Reload** builds it again while the last good build keeps running.
- An agent makes Apps: `add_app` writes a new one in Connect's own `sources/` folder and runs it once you say yes, `reload_app` builds it after each change and gives the errors back, and `local_apps` lists them. A new one is written with the SDK that the `connect-app` command on the Computer is from.
- The Assistant does what is asked in a chat, on the Computer, also while Connect is closed, and uses the Apps on all your Computers. It asks before it deletes anything in an App. Each chat keeps its own account, model, thinking and speed, and sees nothing of your own setup for Claude Code or OpenCode. What you say while it works reaches it at its next step, and one Stop ends all of it. Every word is kept before anyone sees it, so a chat survives a crash. A message that reaches it twice is done once.
- A message takes files, up to 2 GB each. They arrive in parts, go on after a restart, a lost connection or a full disk, and the agent gets their paths and sees the pictures. They are deleted with their chat, and 48 hours after they arrived when they were never sent.
- A chat's files, and the pictures its tools gave back, open at an address of their own that ends. Messages carry only where a picture is, so a chat with many loads far faster.
- The Assistant knows how to show a picture, a video or a file of its Computer in a chat.
- An App can be switched off for one chat. From the next message on the Assistant is not told of it there, and can’t use it on any Computer.
- The Assistant does things by itself at a time, once when a Computer that was asleep wakes, and goes on when the chat it was asked in is removed. It remembers what it is told, for every chat on that Computer.
- Each Computer keeps its own accounts: Claude, which runs on its Claude Code, and ChatGPT, Grok, GitHub Copilot, OpenCode Go, Gemini and many more, which run on the OpenCode inside Connect. It says what is left of their usage, and signs in to one with a link and a code, or a key, none of which it keeps itself.
- It installs Claude Code when it is missing, updates one that is too old, and keeps one that can update itself up to date, unless you turned that off.
- One address, `/mcp`, gives an AI the tools of every App that runs on the Computer, and the pages of the cards they draw.
- It tells its address only once the name exists, so your devices reach it at the first try after a restart.
- An App that can’t be downloaded says why while the Computer goes on trying, and so does an update, while the old one keeps running.
