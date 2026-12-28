# @kestack/samples

Small real apps that sign in with auth-toolkit in every way there is, run on your machine only by DevTools' Workbench

## Big picture

Each way to sign in is here once, as an app you can open and click:
a website, a CLI, and an app somebody else made. They call two APIs, Todos and
Notes, which ask one Auth Worker who is calling. Reading them shows how the
[auth-toolkit](../../foundation/toolkits/auth-toolkit/README.md) is meant to be
used, and playing their Scenarios shows that it still works.

| Folder       | What it is                                                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth/`      | The Auth Worker: which of our apps may sign in, and which APIs others may use                                                                 |
| `todos/`     | An API over live RPC, RPC over HTTP and plain HTTP. `contract/` says what each call needs, `client/` is what our website and CLI call it with |
| `notes/`     | An MCP server with one tool to read and one to write                                                                                          |
| `website/`   | Our own website, signed in with the cookie, with several accounts                                                                             |
| `cli/`       | Our own CLI, signed in with a code, showing the todos live                                                                                    |
| `partner/`   | Someone else's app, using Todos and Notes with the official MCP client and nothing of ours                                                    |
| `scenarios/` | The walkthroughs that check all of it                                                                                                         |

Everything is real but one thing: Google's page, which is a list of test people.
Nothing here is ever deployed; each stack refuses to. The Partner has one user,
and an address outside `.samples`, so that the Auth Worker's cookie never
reaches it, as with any app somebody else made.

## Usage

### Click through them

Start the `samples` group and `samples-partner` in DevTools' Workbench, at
`http://127.0.0.1:14400`, and open a browser on `samples/website`. Pick Ada on the
sign-in page. How to try each way in is in [AGENTS.md](AGENTS.md#try-it).

### Check them all

With DevTools running:

```sh
pnpm -F @kestack/samples play sign-in-on-a-website sign-in-on-a-cli sign-out-ends-live connect-an-mcp-client connect-two-apis refuse-strangers
```

- Each Scenario plays the real apps from nothing, in a copy of the code.
- The **Tests** page of the worktree in DevTools plays the same, and shows a picture of every step.
