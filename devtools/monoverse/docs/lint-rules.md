# Lint rules

Every oxlint rule this monorepo turns on, and why. `@kestack/monoverse/oxlint`
exports them as `rules`, and the root `vite.config.ts` turns every one on for
every package. It is the only lint config: a package's own `vite.config.ts` has
no `lint` or `fmt` block, because one there replaces the root's for anyone
linting from that folder.

The root config's `ignorePatterns` name the generated files and fixtures no
lint rule reads.

A rule is added only with its reason here. A rule that stops paying for itself
is removed, and its section goes with it.

## Where the root config differs

The root `vite.config.ts` changes a few rules for some files:

- The docs site's examples, the code a reader of the docs sees, keep their
  comments: `monoverse/no-comments` is off there.
- Kabuki apps keep state in Nodes and motion in the Frame, so the docs site's
  demos and articles, and Kabuki itself, cannot import `useEffect`. One that
  must says why in an `oxlint-disable` directive.
- `monoverse/contract-values` runs only on `contract/` folders under a
  package's `src/`, and in a Kabuki app only on those of a service or a
  capability.
- What may not draw cannot import a view library: Kabuki's core, fake, shared
  half and its `hooks` and `direct` renderers, and in a Kabuki app an Actor's
  `shape.ts`, `effects.ts` and `shared/`.
  Kabuki's DevTools keep `react` out of its server and services.

## Comments

The code holds no comments. A comment that repeats the code goes stale and
then lies. A comment that explains a surprise means the code should change
until it is not a surprise: a name, a type, a function, a test. What the code
cannot show, such as a limit imposed by a browser, a library or a protocol,
goes in the package's `docs/`.

A limit such as "two comments per file" was weighed and dropped. No linter
offers it, a lint rule cannot tell a useful comment from noise, and a budget
lets the noise through.

### `monoverse/no-comments`

Reports every comment: `//`, `/* */`, `/** */`, a comment after code on the
same line, and `{/* */}` in JSX. It allows only the comments a tool reads:

- `oxlint-disable…` directives that name the rules they turn off and say why
  after `--`, such as `// oxlint-disable-next-line no-console -- the CLI prints`.
  `oxlint-enable` needs no reason.
- TypeScript directives: `// @ts-expect-error`, judged by
  `typescript/ban-ts-comment` below, and `// @internal` alone on its line,
  which `stripInternal` reads to leave a member out of the published types.
- Triple-slash references: `/// <reference types="vite/client" />`.
- Bundler hints: `/* @vite-ignore */`, `/* #__PURE__ */`, `/* @__PURE__ */`,
  `/* #__NO_SIDE_EFFECTS__ */` and `/* @__NO_SIDE_EFFECTS__ */`.
- `/* @jsxImportSource preact */`: TypeScript and bundlers read it to know whose
  JSX a file is written in.
- `/* glsl */` just before a template literal, on the same line: editors read
  it to colour the shader code inside.
- A shebang line.
- Documentation comments in a published package, as below.

`eslint-disable` is reported: oxlint reads it, but one spelling is enough.

The rule cannot be turned off. A directive naming `monoverse/no-comments` is
an error, reported on the file's first line so a file-wide directive cannot
hide it. It has no autofix on purpose: the commit hook runs `vp check --fix`,
and a note that belongs in `docs/` must not vanish unread.

### Documentation comments

Someone who installs a package reads its `/** */` comments in their editor,
with no code beside them to read instead. So a published package, one whose
`package.json` has no `"private": true`, may document what it exports:

```ts
/**
 * Reads a settings file.
 *
 * @example
 * const settings = readSettings('monoverse.json');
 */
export const readSettings = (path: string): Settings => …
```

A missing one is never an error. One that is there:

- sits on an exported declaration or a member of one: a field of an interface
  or a type, a public member of a class, an enum's member, a key of an exported
  object, a field of a parameter's type. A function kept in an exported object,
  such as `define` in `export const Actor = { define }`, counts as exported.
  So does a type an exported thing names, even one not exported by name: the
  options type of an exported function's parameter, its return type, a type
  an exported interface extends. An editor shows those fields' notes on hover,
  so they are worth keeping. Anything inside a function's body, or inside the
  argument of a call, does not;
- can be reached by a consumer, through the `exports` of `package.json`,
  directly or through such a type;
- starts with one sentence, ending in a full stop. Anything more goes in a
  paragraph of its own;
- is at most 10 lines long, its delimiters counted;
- uses no tag but `@example` and `@deprecated`. The types already say what
  `@param` and `@returns` would. An inline tag such as `{@link}` is one too.

The check is split in two, because a lint rule reads one file. The rule judges
the place and the shape. `monoverse lint` follows `exports` through the index
files and reports a comment on something no one can import. An entry point is
followed when one of its conditions names a source file, such as
`@kestack/source`.

### `typescript/ban-ts-comment`

Bans `@ts-ignore` and `@ts-nocheck`, and requires a description on
`@ts-expect-error`. `@ts-ignore` stays silent when the error it hid is gone, so
it outlives its reason; `@ts-expect-error` fails then.

### `unicorn/no-abusive-eslint-disable`

Reports an `oxlint-disable` that names no rule. A bare directive turns off
every rule for the line or the file, including ones that catch real bugs.

### `monoverse/no-comment-text`

Reports `// text` written as a JSX child. It is drawn on the screen as text,
which is a bug, not a comment. Oxlint has this as
`react/jsx-no-comment-textnodes`, but that rule does nothing unless oxlint's
`react` plugin is on, which also turns on about 30 other rules.

### Unused disable directives

`options.reportUnusedDisableDirectives` is `error`: a directive that no longer
turns anything off is removed, so the ones that stay all mean something. Oxlint
reads it only from the root config.

## Values

### `eqeqeq`

Use `===`. `==` converts its sides first, so `0 == ''` is true. `== null` is
allowed: it is the short way to ask for `null` or `undefined`.

## Imports and exports

A file names what it takes from another file and what it gives. Reading the
top of a file then tells which names it uses, and reading an index file tells
what its module exposes, with no file to open behind a `*`.

### `monoverse/no-star`

Reports `import * as Name from './x'` and `export *` and `export * as Name`
of the package's own files: a path starting with `.`, `/` or `#`. Import and
export them by name.

An import from a package is not judged: `import * as Cloudflare from
'@alchemy.run/cloudflare'` stays. Libraries such as Alchemy are written to be
read as `Cloudflare.Worker` or `Provider.succeed`, and their plain names would
clash with globals (`Worker`, `WebSocket`) or lose their meaning (`succeed`).
Effect's modules are imported from the package's root by name,
`import { Effect, Option } from 'effect'`, which Rolldown tree-shakes to the
same bundle as `import * as Effect from 'effect/Effect'`.

When two files export the same name, such as each Service's `layer`, the
importing file gives each its own name: `import { layer as locksLayer }`.

`export * as Name from './x/index.ts'` is the exception, not the norm: a
package that publishes a namespace turns the rule off on that line and
says so, as
`// oxlint-disable-next-line monoverse/no-star -- an exception: …`. The
namespace's own index file still names every member.

### `typescript/consistent-type-imports`

An import used only as a type says `import type`. The reader then knows it
costs nothing when the code runs, and a build that handles one file at a time
drops it without guessing. `import('x').Type` inside a type is reported too:
the top of the file names everything the file uses. The type of a whole module
is `import type * as Vite from 'vite'` and then `typeof Vite`.

### `import/no-cycle`

Reports files that import each other in a circle. Which of them runs first
depends on who was imported first, so a value can be missing at start.
`monoverse lint` judges circles between modules. This rule also sees one
between the files of a single module. Imports of types only are not counted.

It is the one rule here that needs an oxlint plugin that is off by default.
Naming any plugin replaces oxlint's defaults, so `plugins`, exported beside
`rules`, names the defaults and adds `import`. That plugin also turns on
`import/default` and `import/namespace`, which repeat what TypeScript reports,
so `rules` sets both to `off`. `src/tests/rules.test.ts` fails if an oxlint
upgrade adds or drops another rule this way.

### `monoverse/contract-values`

A `contract/` folder is what two sides agree on, so it holds types and as
few values as can be. As values it exports only a `Context.Service`, an
error class and a `const` holding a plain fixed string; everything else is a
type. It re-exports only from inside itself. The nearest `contract` folder
around a file is the one judged.

### Few exports, a guideline for now

An entry point exports as few names as it can. A long list of loose names
overwhelms whoever reads it; a few namespaces, each with a few members, read
like a table of contents. Kabuki's root is the shape to aim for: a handful
of namespaces and no loose types.

It is not a lint rule yet, because a cap today would fail about a dozen
entry points at once (`ai-toolkit/contract` alone has 28 values and 26
types). When it becomes one, it belongs in `monoverse lint`, which knows a
package's entry points from its `package.json` `exports`.

### `monoverse/values-before-types`

In an index file, every value export comes before every type export, so the
file reads as two sections: what the module does, then the types it describes
them with. A class or an enum is a value. One statement does not mix the two:
`export { a, type A } from './a.ts'` is split into `export { a }` and
`export type { A }`.

It judges only index files. In any other file a type sits next to the code
that uses it.

## Weighed and not taken

- `no-inline-comments` and `no-warning-comments` (`TODO`, `FIXME`):
  `monoverse/no-comments` covers both.
- `capitalized-comments`: style only.
- `import/no-namespace`: it judges imports of other packages too. `monoverse/no-star` covers imports and exports
  with one message.
- A `types.ts` beside each `index.ts`, holding the module's types: every
  caller would import a module twice, and a module of types only would need an
  empty index. `monoverse/values-before-types` keeps the index readable
  instead.
- anti-slop's `require-safety-comment-for-type-assertion`: it asks for a
  comment on every type assertion. Unsafe assertions are better banned than
  explained.
- `eslint-plugin-no-comments`: the same ban, but its autofix deletes comments
  during the commit hook.
