---
'@kestack/devtools-kabuki': patch
---

One name, one live Kabuki Session. DevTools no longer renames a page whose name is taken: if the page holding the name still answers, the newcomer is told `Taken` and does not connect, and may take the name over, which tells the old page `TakenOver` and stops it dialing. A page that no longer answers, as after a reload, loses its name at once. The link a page shows is `Off`, `Looking`, `Connected`, `Taken` or `TakenOver`, and the `KabukiSession` calls `takeOver()` and `rename({ name? })` act on it.

A Session whose line drops, or that misses two pings 5 seconds apart, is Reconnecting for 30 seconds, then Gone. `KabukiSessionSummary` carries `status`, `Connected` or `Reconnecting`. A call through DevTools waits up to 10 seconds for a Session that is Reconnecting, and a stream follows it to its new line.

`evaluate({ code })` runs code in the page as the body of an async function and answers its value made JSON-safe, or what it threw. The MCP tools gain `js_eval` and `kabuki_instance`, and `kabuki_sessions` says which are Reconnecting.

The Sessions are one Actor, `Sessions`, with a `Session` Child per name; the old registry is gone.

**Breaking:** the Inspector's `wide` is `page` or `trail`; `panel`, which split its box in two, is gone. With `trail` an Actor opens as the next screen of the `Trail` the Inspector is placed in.
