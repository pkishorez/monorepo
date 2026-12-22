# The Workbench runs a project's apps

**Status:** accepted. Replaces the part of
[ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md) that says DevTools
starts no app

Trying a change to Connect takes four programs, each with addresses and env of
its own, in whichever worktree holds the change. A person or an agent starts
them by hand and loses track of what runs where.

- **DevTools runs what a worktree's `workbench.ts` describes**, built as
  production is, on addresses of that worktree's own.
- **Only what is asked for starts and stops.** An app others need says so when
  it is not running; nothing starts it for them. A start waits up to 30 seconds
  for the apps it uses that are up or on their way, so starting all of them
  together works.
- **A start always builds**, and a change to the code takes effect at the next
  restart. Nothing watches files.
- **Every process ends with DevTools.** Each command runs under a small keeper
  that reads from a pipe DevTools holds. When DevTools goes, however it goes,
  the pipe closes and the keeper ends the command and all it started. Only a program
  that detaches itself on purpose can outlive it.
- **Processes know nothing of apps.** A Process is one command or one static
  site. An Instance is a Kabuki Actor that builds, then holds one Process.
- **The screen asks over RPC and an agent over MCP**, both of the same
  Instances. Secrets go in by the screen alone.

## Consequences

- Running means the process is alive, not that the app is ready. The log says
  the rest.
- Restarting DevTools stops every app, and it starts none of them again.
- A port comes from the names of the project, the worktree and the Instance, so
  an address stays the same. When another program holds that port, the app
  fails and says so.
