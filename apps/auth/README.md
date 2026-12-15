# auth-worker

The one Auth Worker every kestack app signs in through, auth-toolkit deployed at auth.kishore.app, at auth.kestack.dev for staging and previews, and at auth.kishore.computer for local development.

## Big picture

`@kestack/auth-toolkit` builds the Auth Worker; this app only deploys it.
Each domain has exactly one Auth Worker, which shares one cookie with every
app under it, and has its own accounts:

| Stage     | Auth Worker             | Who signs in through it                           |
| --------- | ----------------------- | ------------------------------------------------- |
| `prod`    | `auth.kishore.app`      | production                                        |
| `staging` | `auth.kestack.dev`      | staging, and every pull request's preview         |
| `local`   | `auth.kishore.computer` | every worktree on this machine, never one per app |

It moved here from `pkishorez/mine`'s `packages/auth` with its Alchemy names
unchanged: the Stack `KishoreAuth`, the Stage `prod`, and the resources
`Worker`, `authv2` (the D1 database, retained even if the Stack is destroyed)
and `AuthSecret` (generated once; a new one signs every User out). Alchemy's
state knows each by its name, so never rename one: that makes a new one. See
[ADR 0016](../../docs/adr/0016-the-auth-worker-deploys-from-this-monorepo.md).

Any user with a valid Google account may sign in. Fake mode never reaches this
Worker: it signs in with auth-toolkit's Sign-in fake. Every origin under the
cookie's domain (`COOKIE_DOMAIN`) is trusted, and no other is. The Hybrid and
Connect apps sign their web views in through the system's sheet, so the Worker
lists their schemes.

The code is three files. `alchemy.run.ts` says what is deployed and with which
settings, `src/worker.ts` hands every path to auth-toolkit, Better Auth under
`/api/auth` and the pages' JSON under `/pages/api`, and `vite.config.ts` is for local
development only. A setting goes in the first, and what signing in does goes in
auth-toolkit.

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
  machine, so it needs no Cloudflare account.
- Nothing is built first: Vite runs the Worker and serves the pages' App
  Shell from auth-toolkit's source (`vite.config.ts`), so an edit there
  reloads. The pages are a static app that reads the Worker's `/pages/api`;
  only `/api/*`, `/pages/api/*` and `/.well-known/*` reach the Worker first.
  A deploy bundles auth-toolkit's built `worker` door instead, which serves
  the Shell itself.
- Vite's own CORS is off. It would refuse every origin but localhost, and the
  Worker must answer a preflight itself, as it trusts every app's origin.
- An app's `pnpm dev:real` checks that it answers and stops if it does not.

### Deploy staging and production

Only CI deploys them, through `.github/workflows/release.yml` and
`deploy-auth.yml`. A push to `main` deploys staging. Production ships by hand
([docs/ci.md](../../docs/ci.md#staging-and-the-ship-button)), and a pull
request that reaches it prints production's plan to its summary.
The production deploy then waits for approval on the `auth-production`
environment: read the plan first, as a replaced or deleted `authv2` or
`AuthSecret` signs every User out.

The Google client's redirect addresses must hold each Auth Worker's
`https://<auth>/api/auth/callback/google`.

It needs, in this repository's GitHub settings:

| Kind     | Name                    | What it is                                   |
| -------- | ----------------------- | -------------------------------------------- |
| Secret   | `CLOUDFLARE_API_TOKEN`  | The account holding `KishoreAuth`'s state    |
| Secret   | `CLOUDFLARE_ACCOUNT_ID` | That account                                 |
| Variable | `GOOGLE_CLIENT_ID`      | The Google OAuth Web client                  |
| Secret   | `GOOGLE_CLIENT_SECRET`  | Its secret                                   |
| Secret   | `BETTER_AUTH_API_KEY`   | better-auth's dashboard key, production only |
