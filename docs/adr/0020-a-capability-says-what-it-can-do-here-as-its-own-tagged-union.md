# A capability says what it can do here as its own tagged union

Status: accepted, refined by [ADR 0030](0030-a-plugin-service-is-its-support-union.md). Builds on
[ADR 0018](0018-a-device-capability-is-one-effect-service-the-platform-picks-the-code.md).

A capability runs on the web, in the Android and iOS apps and in the
desktop app, which itself runs on macOS, Windows and Linux. It does not
work the same on all of them: a download may go on after the app closes
or only while it is open, a sign-in sheet exists only in an app, and a
macOS API exists only on a Mac.

The first capabilities said so each in its own way: `support` was
`{ background }` in one and `{ available }` in another, and each error
carried an `Unsupported` reason that any call could fail with. The page
could not tell what was possible before trying, and a yes or no could
not say why, nor carry the cases in between, such as an app that needs a
permission first.

So each capability answers `support` with a tagged union of its own:

- **A variant per case**, named for what the app can do (`Background`,
  `WhileOpen`, `Sheet`, `NeedsPermission`), not for a level.
- **A method that works only in some cases is on those variants.** The
  page gets `open` only from a `Sheet`, so it cannot call it where there
  is none, and the compiler says so. Methods that work everywhere stay
  on the Service.
- **A case where the capability cannot work is `Unavailable`**, the one
  shape every capability shares: a `reason` of the capability's own and
  the `platform` (`{ shell, os }`) it is on. A different message for the
  person means a different reason.
- **Plain-data unions are Schemas**, so a page can keep them in its
  Model. A union whose variants carry methods is a type.

What every capability shares stays in `@kestack/web-platform`:
`platform()` with the OS, `plugin()`, `Unavailable` and `unavailable()`.
The plugin contract under the union is plain JSON, the same on every
version; the Service turns it into the union for the platform it runs on.
A desktop version for some operating systems only lists them, and the
shell never makes it elsewhere, so its native code never loads there.

A version that answers against what `support` said, such as a plugin that
refuses `open` as unsupported after `support` gave a `Sheet`, is a broken
build, not a failure the page can act on: the Service dies with a message
naming the capability, rather than adding a reason every caller must
handle.

## Considered options

- **Levels (`full`, `limited`, `none`) per feature, and one shared
  `CapabilityUnsupported` error.** The same everywhere, but it cannot say
  why, cannot carry a case such as "needs permission", and leaves every
  method callable where it cannot work, to fail at run time.
- **A support flag per method.** Grows with every method, and still
  leaves them callable.

## Consequences

- A page switches on the union (`Match.tag`, or `_tag`) and does what
  fits; there is no "is this supported" error to catch.
- Adding a case to a union breaks the pages that switch on it
  exhaustively, which is the point: they must decide what to do there.
- A capability whose methods split along different lines on different
  platforms is two capabilities.
