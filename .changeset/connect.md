---
'@kestack/connect': patch
---

`@kestack/connect` is rewritten. `ke-connect` makes a machine one of your Computers: it signs in, opens a tunnel, and runs the Plugins you add, so you reach them from your phone.

**Breaking**

- Nothing from the last version carries over: its commands, its built-in `code` Plugin and its `connections/` folders are gone. Update every Computer with `npm i -g @kestack/connect@latest`, since Cloud refuses a CLI that sends no contract generations.
- A Computer keeps everything in `~/.local/share/kestack/connect/<computer>/`.

**Minor**

- `ke-connect` runs this Computer. `stop`, `list` and `forget` act on the Computers of this machine.
- `add`, `remove`, `plugins` and `update` manage your Plugins. One comes from Connect's own release list, a GitHub repository, or a local folder named `local-…`, which runs only here.
- `build`, `check`, `release` and `releases` build, check and release a Plugin.
- Each Plugin runs as a process or in Docker. One that crashes starts again after 1, 5 and 30 seconds, and one whose Computer lacks something says what to do about it.
- An update that could not read the data a Plugin keeps is held, and you are told why. `update <plugin> --force` takes it and sets that data aside. Only `remove --delete-data` deletes a Plugin's data.
- A new tunnel gets twenty minutes to answer, as Cloudflare can be slow to publish its address.
- Every downloaded file is checked against its release's hash, and the tunnel answers only calls Cloud signed.
- `/testing` starts a real Computer in a test.
- `build` stamps into `plugin.json`, as `contracts`, the generation of the Host API the Plugin was built against and of its `actions.snapshot.json`.
