# 33. Every call is labelled and every caller listed

Date: 2026-12-28

## Status

Accepted. How it works is in [Who may call what](../access.md). Replaces [ADR 0023](./0023-one-server-door-guards-per-protocol.md)'s `auth.rpc` and `auth.http`, and dynamic registration in [ADR 0009](./0009-mcp-clients-register-themselves.md). Changes `Authz.scope` and `Authz.policy` of [ADR 0020](./0020-one-guard-for-both-protocols-as-authz.md). Keeps [ADR 0010](./0010-device-login-is-a-first-party-session.md). [ADR 0035](./0035-labels-say-own-apps-and-third-party.md) renames `Authz.required`, `Authz.shared` and `sharedApis`.

## Context

- A call with no `Authz` on it is open to anyone, and nothing says so.
- `Authz.required` lets in a third-party Access Token with no useful Scope. `Authz.scope` refuses First-Party callers. No guard means "ours, or theirs with permission".
- Any program can start a Device Login under any name. Once approved it holds a token that works on every Consumer Backend.
- Each backend writes its own CORS, and nothing checks the `Origin` a cookie came from.

## Decision

1. **Every call has a label**: `Authz.public`, `Authz.required` (First-Party only) or `Authz.shared(permission)`. A server given a call without one does not compile.
2. **A backend lists its callers** in `Guard.make`: websites, apps, third parties. Each must be given, `'none'` included. The same list answers CORS.
3. **The Auth Worker lists the First-Party apps.** An unknown one cannot sign in, and a Sign-in remembers its app for the Guard to check.
4. **A Device keeps a Sign-in**, not an Access Token.
5. **An API defines its permissions and their words**, and publishes them in its Protected Resource Metadata. The Auth Worker reads them, only from the APIs it lists.
6. **Third-party apps are known by web address** (Client ID Metadata Documents) alone, and the Consent Screen is always shown.
7. **A policy adds to the label.** The contract names it, the server decides it.
8. **`serve` is a door per protocol**; `Authz` stays one for all.
9. **A person may keep a note** on a Sign-in or a connection, in a table of our own.

## Considered options

Tried against better-auth 1.7.12, in memory, on 2026-12-28.

- **OAuth's device grant for our own CLIs.** Rejected. Two laptops with one CLI cannot be told apart, and signing one out signed out both once the first tried again. With Sign-ins each was its own, and Better Auth refused a CLI that tried to change the app on its Sign-in.
- **A secret inside a CLI.** Rejected: everyone who downloads it has it (RFC 8252, 8.5).
- **Keep dynamic registration.** Rejected. An app that registered itself is held to the Scopes of that day, and was refused a permission and an API added later. An app known by its web address was not. The cost is that AI apps without support cannot connect. The Authorization Server Role is off in production, so none is lost.
- **Let an allowed app connect again without asking**, as Better Auth does. Rejected: a second copy, perhaps someone else's, got in unseen.
- **Take one permission away, or disconnect one copy.** Left out. Better Auth has no way to do either, and we will not edit its token records for them. Removing the whole app already marks its tokens revoked, and stays.
- **One Guard with a method per protocol.** Rejected: an RPC server grew from 89 to 153 kB gzipped, since a bundler keeps every method. A label for each protocol saves 2 kB at most, so `Authz` is not split.

## Consequences

- A program can still claim another's name. The person approving is the check.
- A third-party app keeps access for up to 10 minutes after it is removed.
- Approving an app for a second API replaces its approval for the first, though its tokens still work. So the Home Page lists tokens, and the first API may ask again.
- The Auth Worker reading an API's page, and notes linked to a connection, are ours and not Better Auth's. Each needs a test.
- Published doors change: `auth.rpc`, `auth.http`, `authAs` and `verify` are gone, and every app here moved in the same change. What an installed app sends stays the same.
- A Sign-in from before this has no app recorded. A Guard that lists any app lets it in, so nobody is signed out.
- Rate limiting stays off, and is decided apart.
