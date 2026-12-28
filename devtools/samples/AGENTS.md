# samples

Small real apps that show and check how auth-toolkit is used. What each is, is
in the [README](README.md).

## Rules

- One package holds them all, and `workbench.ts` lists each as an app of its own.
- Nothing is faked but Google's page. No Fakes, no Scenes, no `dev:fake`.
- Nothing is deployed. A stack starts with `onlyHere`, which refuses to.
- `partner/` never imports anything of this repo: it stands for an app whose
  maker knows only our addresses.
- An address comes from `sample(name)` or the env `workbench.ts` gives, never typed in.
- The Scenarios play together, on the same apps. Each signs in as a `newPerson`,
  counts only what it made, and never edits code or stops an app.
- The apps run on Bun. `website/` is built with Vite on Node.js, as every website.
- A new way to sign in, or a new rule about who may call what, gets a sample
  that shows it and a Scenario that fails without it.

## Try it

Run it as the [workbench skill](../../.claude/skills/workbench/SKILL.md) says.

1. Start `samples/auth`, `samples/todos`, `samples/notes`, `samples/website` and
   `samples-partner`, then `samples/cli`.
2. **Website.** Open a browser on `samples-website`, press **Sign in** and pick
   Ada. Or open `<samples/auth's address>/api/auth/fake/sign-in?as=ada&return_to=<address>`,
   which does the same with no clicks.
3. **CLI.** Its log says `To sign in, open …/device?code=…`. Open that in the
   same browser and press **Approve**. The log then follows your todos. To add
   one: `node cli/dist/todos.mjs add "Buy milk"`, with the `AUTH_URL` and
   `TODOS_URL` it was given, and `KESTACK_HOME` as
   `.workbench/samples-cli-1/data`.
4. **Partner.** Open a browser on `samples-partner`, press **Connect Notes**, and
   untick what it may not do. **Remove every todo** is always refused.
5. **Remove access.** Open `samples/auth`'s address: the Home Page lists the CLI
   and the Partner.

- The CLI ends when it is signed out. Start it again to sign in.
- A CLI removed on the Home Page finds out at its next call, or when its live
  connection is checked again, about every 5 minutes.
- The Partner still reads for up to 10 minutes after it is removed, with the
  Access Token it holds. **Renew access** shows at once that it gets no new one.
- After a change to `todos/client`, start both the website and the CLI again.
