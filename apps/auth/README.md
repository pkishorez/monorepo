# auth-worker

The one Auth Worker every kestack app signs in through, auth-toolkit deployed at auth.kishore.app, and at auth.kishore.computer for local development.

## Big picture

`@kestack/auth-toolkit` builds the Auth Worker; this app only deploys it.
Every app under `kishore.app` signs in through `auth.kishore.app`, and every
app under `kishore.computer` through `auth.kishore.computer`. Both share one
cookie across their subdomains, so each needs exactly one Auth Worker: run
one local Auth Worker for every worktree, never one per app.

It moved here from `pkishorez/mine`'s `packages/auth` with its Alchemy names
unchanged: the Stack `KishoreAuth`, the Stage `prod`, and the resources
`Worker`, `authv2` (the D1 database, retained even if the Stack is destroyed)
and `AuthSecret` (generated once; a new one signs every User out). See
[ADR 0016](../../docs/adr/0016-the-auth-worker-deploys-from-this-monorepo.md).

Who may sign in is the `ADMIT` secret, not code, as this repo is public. Fake
mode never reaches this Worker: it signs in with auth-toolkit's Sign-in fake.

## Usage

### Run the local Auth Worker

Copy `.env.example` to `.env` and fill it, then start it once for every
worktree:

```sh
pnpm -F auth-worker dev
```

- Portless serves it at `https://auth.kishore.computer`, named outright so no
  worktree's branch is added in front.
- It runs Stage `local`, whose D1 and secret stay in `.alchemy/` on this
  machine.
- Nothing is built first: Vite runs the Worker and serves the pages from
  auth-toolkit's source (`vite.config.ts`), so an edit there reloads. A
  deploy bundles auth-toolkit's built `worker` door instead.
- An app's `pnpm dev:real` checks that it answers and stops if it does not.

### Deploy production

Only CI deploys production, from `main`, through
`.github/workflows/deploy-auth.yml`. Every run prints the plan to its summary.
The deploy then waits for approval on the `auth-production` environment:
read the plan first, as a replaced or deleted `authv2` or `AuthSecret` signs
every User out.

It needs, in this repository's GitHub settings:

| Kind     | Name                    | What it is                                              |
| -------- | ----------------------- | ------------------------------------------------------- |
| Secret   | `CLOUDFLARE_API_TOKEN`  | The account holding `KishoreAuth`'s state               |
| Secret   | `CLOUDFLARE_ACCOUNT_ID` | That account                                            |
| Variable | `GOOGLE_CLIENT_ID`      | The Google OAuth Web client                             |
| Secret   | `GOOGLE_CLIENT_SECRET`  | Its secret                                              |
| Secret   | `BETTER_AUTH_API_KEY`   | better-auth's dashboard key                             |
| Secret   | `AUTH_ADMIT`            | Who may sign in: emails and `@domain`s, comma-separated |
