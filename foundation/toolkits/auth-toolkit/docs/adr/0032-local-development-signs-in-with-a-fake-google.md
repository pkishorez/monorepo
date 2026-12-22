# 32. Local development signs in with a fake Google

Date: 2026-12-22

## Status

Accepted. Extends [ADR 0024](./0024-test-users-go-one-sign-in-fake.md), whose Sign-in fake stays for fake mode. Answers again, in another way, what the Test Users of [ADR 0022](./0022-test-users-at-the-auth-worker-local-mode-becomes-the-fake.md) were for.

## Context

The Workbench runs the real, built apps of any worktree, for people and agents. Each needs an Auth Worker, and the real Google stands in the way: it accepts only registered addresses, so there could be one Auth Worker for the whole machine, and an agent has no Google account to sign in with.

ADR 0024 removed Test Users because nothing used them, and because they cost a second way to sign in: a route, a mark on every User and a refusal on every guard.

## Decision

Only Google is replaced. `authWorker({ google: fakeGoogle() })`, from the `worker/fake-google` door, puts a better-auth plugin where Google's provider was:

- "Continue with Google" opens a page of the Auth Worker's own, where a person picks or names anyone at `kestack.test`. Everything after it is better-auth's own callback, so Sign-ins, cookies, `admit`, several Accounts, Device Login and the Sign-in Sheet run unchanged.
- `/api/auth/fake/sign-in?as=ada&return_to=<url>` starts the same sign-in with the person already chosen, for agents. It leaves only for an address under the Shared Cookie Domain.
- A name is always the same User id, `fake-ada`, so another app's data still belongs to Ada after the Auth Worker's is deleted.
- Its cookies are named for its domain. A cookie of the Auth Worker at `auth.kishore.computer` also reaches `auth.feat-a.kishore.computer`, and must not be taken for its own.

It is not a setting. The page and the link are code only a developer's machine imports: lint refuses the door elsewhere, and `apps/auth` runs it from its own file on a Stage that cannot be deployed.

An app is never told which Google is behind its Auth Worker.

## Considered options

- **A dialog in the app**, with no redirect. Rejected: it puts local-only code in every app, and in the Device Screen and the Sign-in Sheet too, which reach Google without the app.
- **Test Users again.** Rejected: a second way to sign in, where replacing Google needs none.
- **The Sign-in fake.** It has no Auth Worker, so it cannot sign a real Launcher in to a real Cloud.

## Consequences

- The real Google is tried only where its address is registered: at `auth.kishore.computer`, staging and production.
- Whoever can reach a fake Auth Worker can be anyone on it, so it never guards real data.
