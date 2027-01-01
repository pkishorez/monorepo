---
name: flows
description: How to show, list, test, record or share the Flows of an app in this monorepo, with DevTools' flows_* MCP tools. Use whenever the user says "flow" or "flows", or "component states", such as "show me the flows", "show me every state of the bar", "build the flows", "test the flows", "record the flow" or "give me a link for my phone", and before saying that a change to a screen is done.
---

# Flows

A Flow is what a person does in an app, step by step, on its fakes. **Component states**
are one Actor in each state it can be in, shown one after another. For anything about
either use only the `flows_*` tools of the `devtools` MCP server: they need no
app running, no browser and no sign-in. What each takes is in its own description.

| The user says                              | Use                                         |
| ------------------------------------------ | ------------------------------------------- |
| "Show me the flows", "give me the URL"     | The routine below, ending in `flows_build`  |
| "Which flows are there?"                   | `flows_list`                                |
| "Every state of the bar", "add a state"    | Write it as `Flow.states`, then the routine |
| "Do the flows work?"                       | `flows_test`                                |
| "Record it", "send me a video"             | `flows_record`                              |
| "A link from anywhere", "outside my Wi-Fi" | `devtools_tunnel`, then the routine         |
| "Close the tunnel"                         | `devtools_tunnel`, off                      |

## The routine

1. **Which app.** The one the user names. Otherwise each app your changes touch:
   read `git diff` against `main` and what the user asked for.
2. **Which Flows and components.** `flows_list`, then pick those the work changed or added, also where
   only the look or the movement on the way changed. Not all of them: the list is for a
   person to go through.
3. **Is one missing?** When no Flow shows the change, write it first, as
   [flows.md](../../../foundation/kabuki/docs/flows.md) says. A component whose look or
   movement in several states is the point gets component states.
4. **Play them** with `flows_test`. Fix what fails before you show anything.
5. **`flows_build`** with their ids as `changed`. Call it once for each app.
6. **Answer** with how many changed and every link it gave, for this Mac and for the
   Wi-Fi. Say that a phone warns once about the certificate. Nothing more is needed:
   the list on the page has the changed ones on top.

## Never

- Turn the tunnel on unless the user asks: whoever has the link can use DevTools.
- Start a server, or open a browser, to show Flows.
- Say a link works when `flows_build` failed. Say what it said.

DevTools not running, or its tools missing, is in the
[workbench](../workbench/SKILL.md#before-anything) skill.
