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
| `local`   | `auth.kishore.computer` | an app on this machine that needs the real Google |
| `fake`    | any local address       | one worktree's apps, with a fake Google           |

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

Someone else's app, such as Claude, may ask for one API: Connect's `/mcp`
(`CONNECT_API`), the one on the same domain. A preview's Connect is on none, so
no AI signs in to it.

`alchemy.run.ts` says what is deployed and with which
settings, `src/config.ts` holds what the real and the fake Worker share, `src/worker.ts` hands every path to auth-toolkit, Better Auth under
`/api/auth` and the pages' JSON under `/pages/api`, and `vite.config.ts` is for local
development only. `src/worker.fake.ts` is the same Worker with a fake Google, and runs
only on the Stage `fake`, which refuses to deploy. A setting goes in the first, and what signing in does goes in
auth-toolkit.

## Usage

### Run it without Google

```sh
pnpm -F "auth-worker^..." build
cd apps/auth && portless auth.my-branch.kishore pnpm start:fake
```

- It needs no `.env`, and any address works: it takes its own from portless,
  and its cookie covers everything beside it, here `*.my-branch.kishore.computer`.
- "Continue with Google" opens a page to pick Ada, Ben or any name.
- An agent signs in with no clicks by opening
  `https://auth.my-branch.kishore.computer/api/auth/fake/sign-in?as=ada&return_to=<the app's page>`.
  Its log shows this link when it starts.
- Its data is in `.alchemy/`, apart from the Stage `local`'s. A restart keeps
  everyone signed in.
- Anyone who can open its address can be anyone on it, and
  `PORTLESS_TAILSCALE=1` opens it to your tailnet, so keep real data out.

### Run it with the real Google

Copy `.env.example` to `.env` and fill it, then start it:

```sh
pnpm -F auth-worker dev
```

- Portless serves it at `https://auth.kishore.computer`, named outright so no
  worktree's branch is added in front. `start` is the same without portless,
  for the Workbench: it takes `PORT` and Google's keys from its env.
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
- An app run for real signs in through it, so start it first.

### Deploy staging and production

Only CI deploys them, through `.github/workflows/release.yml` and
`deploy.yml`. A push to `main` deploys staging. Production ships with a release
([docs/ci.md](../../docs/ci.md#staging-and-production)), and a pull
request that reaches it prints staging's plan to its summary.
A replaced or deleted `authv2` or `AuthSecret` would sign every User out, so
both are protected: a plan that would do either fails.

The Google client's redirect addresses must hold each Auth Worker's
`https://<auth>/api/auth/callback/google`.

It needs, in this repository's GitHub settings:

| Kind                | Name                            | What it is                                   |
| ------------------- | ------------------------------- | -------------------------------------------- |
| `production` secret | `CLOUDFLARE_API_TOKEN`          | Production's account                         |
| `production` secret | `CLOUDFLARE_ACCOUNT_ID`         | That account                                 |
| Secret              | `STAGING_CLOUDFLARE_API_TOKEN`  | The account of staging and previews          |
| Secret              | `STAGING_CLOUDFLARE_ACCOUNT_ID` | That account                                 |
| Variable            | `GOOGLE_CLIENT_ID`              | The Google OAuth Web client                  |
| Secret              | `GOOGLE_CLIENT_SECRET`          | Its secret                                   |
| `production` secret | `BETTER_AUTH_API_KEY`           | better-auth's dashboard key, production only |
