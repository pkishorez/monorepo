# @kestack/desktop-shell

## 0.0.1

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`a466069`](https://github.com/pkishorez/monorepo/commit/a4660690c54b59ff830a4eec66fe29cea65b6a79) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Clicking the app in the Dock opens its window again whenever it is closed, even while a plugin's own window, such as a floating one, is still open.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`82b20ae`](https://github.com/pkishorez/monorepo/commit/82b20ae4d83b838e8e08221bab7cecdf2ae66cc7) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The site's own origin is granted the permissions it checks, such as notifications and location. Electron passes that origin with a trailing slash, so comparing it as text refused every check.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`690de5c`](https://github.com/pkishorez/monorepo/commit/690de5c25768ef3ce2bb4927e5bdc3387a9798c9) Thanks [@kishorenuma](https://github.com/kishorenuma)! - The desktop shell of a kestack app: an Electron window on its live site, made from its one `shell.config.ts`.

  - `kestack-desktop dev`, `build` and `package` build the app into `.shell/desktop`, run it with Electron, or make the app a person installs, registered for the app's scheme.
  - The main process runs the `desktop` half of every plugin the app depends on. The page reaches them only through `kestackShell`, which `plugin()` in `@kestack/web-platform/plugins` uses.
  - `desktopPlugin` writes a plugin's desktop version of its plugin contract.
  - The window stays on the site's origin, only the site is granted permissions, and the shell shows its own page when the first launch finds no network.

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`5e4327d`](https://github.com/pkishorez/monorepo/commit/5e4327d23d602474dc689e2200c61ba6d81f1bba) Thanks [@kishorenuma](https://github.com/kishorenuma)! - Each plugin says what it can do where the page runs, as its own tagged union.

  - `platform()` from `@kestack/web-platform/plugins` is now `{ shell, os }`, with `Platform`, `Shell` and `Os` Schemas. `Unavailable` and `unavailable()` give every plugin the same variant for where it cannot work: a reason of its own and the platform.
  - `desktopPlugin(name, make, { os })` runs a desktop version on those operating systems only; elsewhere the shell never makes it. The page's `kestackShell` says the OS.
  - `AuthSession.support` is a `Sheet`, which carries `open`, or `Unavailable` for `Browser` or `AppLacksPlugin`. `open` is no longer on the service, and `AuthSessionError` has no `Unsupported` reason.
  - `BackgroundDownload.support` is `DownloadSupport`: `Background` with `via`, or `WhileOpen` with a `reason`. `DownloadError` has no `Unsupported` reason; a device without storage fails `Failed`.
  - `BackgroundSync.support` is `SyncSupport`, the same two cases.

- Updated dependencies [[`5e4327d`](https://github.com/pkishorez/monorepo/commit/5e4327d23d602474dc689e2200c61ba6d81f1bba), [`d247923`](https://github.com/pkishorez/monorepo/commit/d24792365389f23988fae1658ea3d719fef87f5c), [`232dc20`](https://github.com/pkishorez/monorepo/commit/232dc20f92a0dc91ed51c498f241b68f84526790), [`b4300b5`](https://github.com/pkishorez/monorepo/commit/b4300b5580fecfbb74f34c11d01f75c22dfa14e9), [`9e87206`](https://github.com/pkishorez/monorepo/commit/9e872062be186783f13fcba18800d6e3600814af), [`35b3265`](https://github.com/pkishorez/monorepo/commit/35b32658a6d6cdb8bf9855cc639d9c0d69d47c42), [`7f748ad`](https://github.com/pkishorez/monorepo/commit/7f748ad9376365c22ba5146b2a8c4f11aa45bfa4), [`7d24537`](https://github.com/pkishorez/monorepo/commit/7d2453794c6156501daca47fa1b794dabb8cea3a), [`5648389`](https://github.com/pkishorez/monorepo/commit/564838942759923eb0d3bce3738b5c578ad43dc5), [`2b60c11`](https://github.com/pkishorez/monorepo/commit/2b60c11e1a5ee00630532f477b1ae0585922616e), [`e2b164c`](https://github.com/pkishorez/monorepo/commit/e2b164c318b3134a223a396e786bda14bffdefe2), [`268ef59`](https://github.com/pkishorez/monorepo/commit/268ef59c3fdaed1a40d73e8f39b05b226392c9ee), [`ca372b0`](https://github.com/pkishorez/monorepo/commit/ca372b0c216e326de8de2e217405bbb81b63875d), [`a7b22ee`](https://github.com/pkishorez/monorepo/commit/a7b22eecf0ce3cc4be2677ff71efb8b75f6606de), [`3ea3c49`](https://github.com/pkishorez/monorepo/commit/3ea3c49293c4259f7f3bc1a5838bae77c1741cf3), [`eb4b4c2`](https://github.com/pkishorez/monorepo/commit/eb4b4c232008ae8c6b4273750190092872b4a6dc), [`79c91a8`](https://github.com/pkishorez/monorepo/commit/79c91a8942933968a8fa7f9599ecd9b41414716c), [`ec11b6b`](https://github.com/pkishorez/monorepo/commit/ec11b6b796b52cecdb0cad4f59fa215498bace89), [`df68597`](https://github.com/pkishorez/monorepo/commit/df68597356be71dff36d2da4b429018d577327a4), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/web-platform@0.0.7
