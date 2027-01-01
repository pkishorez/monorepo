# Flows are built and shown by one tool

**Status:** accepted

To show a person the Flows of a change, an agent started the app the fake way, opened a
browser on it, listed the Flows, made a server of its own for the phone, and explained
which ones to look at. Each agent did it in another way, and what it had started stayed.

- **One tool, `flows_build`, does it.** It takes the Flows that changed, builds the app on
  its fakes and answers the links. `flows_list`, `flows_test` and `flows_record` are the
  rest, and each needs nothing running.
- **A build is files under a path**, `/flows/<project>/<worktree>/<app>/`, on DevTools'
  own port. So many apps and worktrees are shown at once, a link stays the same over
  builds, and there is nothing to stop.
- **Builds are kept until their worktree is deleted**, and served again after DevTools is
  started again.
- **The Wi-Fi gets those builds and nothing else**, from a server of its own, over https
  with a certificate made here. A microphone needs https.
- **One tunnel is for the whole of DevTools**, not for one build. `devtools_tunnel` turns it
  on or off, only when asked. Its link carries a key, MCP is never reached through it, and
  it closes two hours after a page was last opened through it. A page left open does not
  keep it open.

## Considered

- **A tool that stops a build.** Files cost nothing to keep.
- **A tunnel for each build.** Several links to keep apart, and each takes its time to start.
- **Serving all of DevTools on the Wi-Fi.** It runs code on this computer, and a Wi-Fi is
  shared with others.

## Consequences

- An app needs a fake Way that is a `staticSite` with a `build`, whose files work under any
  path.
- A phone warns about the certificate once.
- `kabuki_flows`, `kabuki_play_flow` and `workbench_record` are gone.
