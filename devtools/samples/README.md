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
Nothing here is ever deployed; each stack refuses to.

The Partner is there because the others are all ours, and trusted. It stands for
an app of another company: it knows only our addresses, imports nothing of this
repo, and must ask a person before it may do anything. Its address is outside
`.samples`, so the Auth Worker's cookie never reaches it, as with any app somebody
else made. That is why it is not in the `samples` group: a group's name is part of
its apps' addresses. Each browser that opens it has a connection of its own.

## Usage

### Install Bun

The samples run on [Bun](https://bun.sh), which starts them about twice as fast
as Node.js. The rest of the repo needs only Node.js.

### Click through them

Start the `samples` group and `samples-partner` in DevTools' Workbench, at
`http://127.0.0.1:14400`, and open a browser on `samples/website`. Pick Ada on the
sign-in page. How to try each way in is in [AGENTS.md](AGENTS.md#try-it).

### Check them all

With DevTools running:

```sh
pnpm -F @kestack/samples play samples
```

- They play at the same time, in a copy of the code, on apps that stay up. A
  second play with no change in between takes seconds.
- **Tests**, under `samples` in DevTools, plays the same, and shows a picture of
  every step.
