# @kestack/plugin-auth-session

## 0.0.1

### Patch Changes

- [#159](https://github.com/pkishorez/monorepo/pull/159) [`a938421`](https://github.com/pkishorez/monorepo/commit/a938421383337dee5e3b334165339eb3ec7cc362) Thanks [@kishorenuma](https://github.com/kishorenuma)! - New: signs an app's shell in through the system. `AuthSession` opens a URL in the sign-in sheet on iOS, a Custom Tab on Android or the system browser on desktop, and gives back the callback URL. In a browser its `support` is `Unavailable`, with the reason.
- Updated dependencies [[`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1), [`690de5c`](https://github.com/pkishorez/monorepo/commit/690de5c25768ef3ce2bb4927e5bdc3387a9798c9), [`d774a67`](https://github.com/pkishorez/monorepo/commit/d774a67db4c615ce71bee70c6a7d24845f3ec1e1)]:
  - @kestack/auth-toolkit@0.0.7
  - @kestack/desktop-shell@0.0.1
  - @kestack/web-platform@0.0.7
