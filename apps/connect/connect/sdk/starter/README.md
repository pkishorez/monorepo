# A Connect App

It works as it is: a list of notes, kept on this Computer. Change it into the
App you want.

```
package.json         `connect`: its id, name, icon and description. Never change the id
src/
├── contract.ts      what it keeps and what it can do, for its screen and for an AI
├── app-server.ts    its server: the table, and what each call does
├── app-ui.tsx       its screen, put together
└── ui/
    ├── replica.ts   the rows on the device, and each change shown at once
    ├── actor.tsx    what the screen remembers and does
    └── view.tsx     how it looks
```

- Everything the SDK offers, with examples, is in
  `node_modules/@kestack/connect-sdk/README.md`. Read it before you add anything.
- Its parts for a screen are in `node_modules/@kestack/web-platform/README.md`.
- To let changes wait while a Computer is away, follow “Change things while a
  Computer is away” in the SDK's README: every App shows it the same way.
- Use only what is in `node_modules` now. Nothing else can be installed.
- Check it with `node node_modules/typescript/bin/tsc -p .`, then reload it in
  Connect. Reloading builds it, and says what is wrong.
- A saved field keeps its name and its meaning, or what was saved can't be read.
