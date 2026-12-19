# @kestack/devtools-kabuki

## 0.0.19

### Patch Changes

- [#176](https://github.com/pkishorez/monorepo/pull/176) [`b7d0b76`](https://github.com/pkishorez/monorepo/commit/b7d0b7610a1f878f279ab0aa79be0ede095c3c0d) Thanks [@kishorenuma](https://github.com/kishorenuma)! - **Patch**

  - It ships its TypeScript source in `src`, with a source map for every file in `dist` and a declaration map for every `.d.ts`. Go-to-definition lands in the source, and the `@kestack/source` condition, which the Web Platform's `app()` turns on under `vite dev`, now resolves outside this monorepo: an app needs no plugin to strip it.
  - It is marked free of side effects, CSS aside, so a production build drops it when `connect` is only called under `import.meta.env.DEV`: about 38 KB gzipped less in Bexify.

- Updated dependencies [[`35411c5`](https://github.com/pkishorez/monorepo/commit/35411c52b2e348acf913e607740e6c5e9f265760), [`5a496ed`](https://github.com/pkishorez/monorepo/commit/5a496edcace3a30d21c427fb9418f5d67eaac8e5)]:
  - @kestack/kabuki@0.0.7
  - @kestack/web-platform@0.0.8

## 0.0.18

### Patch Changes

- [#130](https://github.com/pkishorez/monorepo/pull/130) [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1) Thanks [@pkishorez](https://github.com/pkishorez)! - First release on npm. `@kestack/devtools-kabuki` connects a Kabuki app to DevTools, and shows DevTools in a drawer over the app.

  **Minor**

  - `/app`: `connect` is an Attachment that dials DevTools. `KabukiDevtools` puts DevTools in a drawer over a running app, and `KabukiPanel` draws the same where you place it. It is loaded apart from the app, and leaves the app untouched.
  - The Outline shows the app's Actors as a tree. Each says how many of its actions can run now and opens them, and can have a box drawn around it on the page. Give a Message a `title` for its button to read well.
  - Give `connect` and the drawer a `FakeWorld` to run its Fakes' controls, play its Stories and start everything over.
  - Remote says whether DevTools sees the app, and opens its page there.
  - `/styles.css` is the drawer's styles: import it after the Web Platform's.
  - `/devtools` is what the DevTools app and server are built on: `KabukiSession`'s calls, `remote`, `kabukiRoutes`, and `Devtools`, the drawer's Actor. An app DevTools itself serves connects with no `url`.
  - A Kabuki Session that stops answering stays in `/kabuki/sessions`'s `watch` for a minute with its `leftAt`, unless it comes back. `list` and the MCP tools still give only those that answer.

- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/kabuki@0.0.6
  - @kestack/web-platform@0.0.7

## 0.0.16

### Patch Changes

- Updated dependencies [[`b9743d7`](https://github.com/pkishorez/monorepo/commit/b9743d7e3b0940f20c83c1e97f335ff4c61c7a79), [`85d0632`](https://github.com/pkishorez/monorepo/commit/85d063272beee88e041d0fb0734af2e0a0ceeb68), [`30b99d1`](https://github.com/pkishorez/monorepo/commit/30b99d1a28c00bb614a0a5180d05cb4355720eed), [`daadcde`](https://github.com/pkishorez/monorepo/commit/daadcdebc5f79a7a8b92b4edbb31a6083ff3414a), [`3e336a0`](https://github.com/pkishorez/monorepo/commit/3e336a09571e36f3934f47935f5864690b959497), [`0346a01`](https://github.com/pkishorez/monorepo/commit/0346a012e50c4c35fabfc9b7a831f91f1469650a), [`58b7d35`](https://github.com/pkishorez/monorepo/commit/58b7d354746d54cbea5dcd123ed3f7e7b8cbe321), [`3944cfc`](https://github.com/pkishorez/monorepo/commit/3944cfc821de6202a60dda1b8c9ed40e18ab7de0), [`db868c4`](https://github.com/pkishorez/monorepo/commit/db868c49075e09bf97c3e35bee7a335d5eb359fb)]:
  - @kestack/web-platform@0.0.6
  - @kestack/kabuki@0.0.5
