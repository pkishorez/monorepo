# @kestack/ai-toolkit/accounts

The accounts a person adds, such as Claude, ChatGPT, Grok or a key: what there is to sign in to, signing in, its models and limits, and an Agent on each.

## Big picture

An `Account` is a provider and a home, the folder its harness keeps it in. The app stores the two and never looks inside. Claude accounts run on Claude Code, the computer's own `claude`; every other runs on OpenCode, inside the app's process. Which harness, which folder and how a sign-in goes stay in here, so an app's code is the same for all.

Accounts of different providers share one OpenCode and one folder. A second account of the same provider gets a folder of its own, and so an OpenCode of its own, open only while it is used and for `linger` after. The first Claude account is the one this computer's `claude` already uses, in `~/.claude`; `signOut` leaves that one alone.

Nothing of the person's own setup reaches an OpenCode account: it starts with `defaults: 'none'`, and its files are all under `folder`. For Claude the app says so with the Agent's `setup.defaults`.

Claude Code may be `Missing`, or `Outdated` when it is older than this package works with. `installClaude` runs Anthropic's own installer. `updateClaude` runs `claude update`, which works only for a Claude Code that installer put there, and `canUpdate` says whether it is. `keepClaudeUpdated` does the same quietly, for an app to run once a day, and says whether the version changed; it does nothing when the person set `DISABLE_UPDATES` or `DISABLE_AUTOUPDATER`. macOS and Linux only.

## Install

See the [top README](../../README.md).

## Exports

### `@kestack/ai-toolkit/accounts`

| Export           | What it does                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Accounts`       | The Service: `providers`, `place`, `status`, `limits`, `signIn`, `useKey`, `signOut`, `open`, `installClaude`, `updateClaude` and `keepClaudeUpdated`. |
| `CLAUDE`         | The id of the provider that runs on Claude Code.                                                                                                       |
| `AccountsFailed` | Tagged error when something could not be read or done, with `why` in words for the person.                                                             |
| `NotSignedIn`    | Tagged error when a sign-in did not work, with `why` in words for the person.                                                                          |

### `@kestack/ai-toolkit/accounts/real`

| Export          | What it does                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `accountsLayer` | `Accounts` over Claude Code and OpenCode, given the `folder` it may fill, the `path` programs are found on, and `linger`. |

## Usage

### Sign in, then see what the account has

```ts
import { Effect } from 'effect';
import { Accounts } from '@kestack/ai-toolkit/accounts';

const add = (provider: string, taken: ReadonlyArray<Account>) =>
  Effect.gen(function* () {
    const accounts = yield* Accounts;
    const account = yield* accounts.place(provider, taken);
    const signingIn = yield* accounts.signIn(account);

    yield* show(signingIn.link, signingIn.code);
    if (signingIn.wantsCode) yield* signingIn.giveCode(yield* askForCode);
    yield* signingIn.ended;

    return {
      account,
      status: yield* accounts.status(account),
      limits: yield* accounts.limits(account),
    };
  }).pipe(Effect.scoped);
```

- A sign-in lasts as long as its Scope: closing it gives up.
- `code` is for the person to type on the page; with `wantsCode` the page gives one to bring back.
- `limits` is null when the provider does not say what is left.
