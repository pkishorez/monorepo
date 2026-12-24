# Folders

How code is laid out inside a package. The aim is that a reader understands a
part by opening one folder, and may ignore every other.

## The rule

**A thing lives with what uses it, as deep as it can go.**

1. **One folder, one responsibility.** A part of any size is a folder with an
   `index.ts`. What it is made of is inside it, as smaller folders of the same
   kind.
2. **Used by one part: inside that part.** Never beside it, and never at the
   top "in case".
3. **Used by several parts: in the nearest folder that holds them all**, and no
   higher. When a user goes, move it back down.
4. **At the top of `src/` is only what the whole package is made of**, about
   three folders, and its entry files, such as `main.ts`, `worker.ts` and
   `index.ts`. Any other file there belongs in a folder.

To place a file, list who imports it. The nearest folder that holds all of them
is where it goes.

## An example

The Launcher's `src/` once held `environment.ts`, `place.ts`, `accounts.ts`,
`listening.ts` and `background.ts` side by side. Nothing said which belonged
together. By their users:

```
src/
├── main.ts
├── commands/                 what a person types
│   ├── connect/
│   ├── status/
│   ├── stop/
│   ├── background/
│   └── shared/
│       ├── which-launcher/   used by every command: the environment, folder and sign-in
│       └── run-launcher/     used by two: connect and background
├── launcher/                 the program that keeps running
│   ├── actor-launcher/
│   ├── rpc/
│   └── services/
│       └── connect-process/  used only by the Launcher
└── services/
    └── cloud/                used by commands/ and launcher/, so it is above both
```

## Names

- Name a folder for its job, not for its technology or its kind of file:
  `downloads/`, not `http/`; never `utils/`, `helpers/` or `common/`.
- `shared/` holds what several siblings use, at the level of those siblings.
- `services/` sits at the nearest level above everything that asks for them. A
  service only one part asks for is in that part's own `services/`.

## What not to do

- Do not make a folder that only passes things through to its one child.
- Do not split a small file to make the tree deeper. Depth follows
  responsibilities, not lines.
- Do not keep a second way to run something. The Workbench runs the real app,
  and fake mode runs it alone.

`monoverse lint` checks who may import what, from each package's
[`monoverse.json`](../devtools/monoverse/README.md). A door open to many folders
is a hint that the thing behind it sits too low; a door used by one, that it
sits too high. In a Kabuki app, the `kabuki-guidelines` skill says the same for
Actors, with exact names.
