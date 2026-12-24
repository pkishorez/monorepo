# Agent rules for the Auth Worker

What it is and how it deploys is in [README.md](README.md). What signing in
does is in `@kestack/auth-toolkit`: change it there.

## Try it

Run it as the [workbench skill](../../.claude/skills/workbench/SKILL.md) says.

- Start `auth` the `fake` way. It needs nothing else.
- It has no browser of its own: open one on an app that signs in through it,
  such as `connect/cloud-ui`, and press **Continue with Google**. "Local sign-in"
  offers Ada, Ben or any name.
- A link that signs in with no clicks is in
  [its README](README.md#run-it-without-google).
- The `google` way needs a real account, so it is for the user.
