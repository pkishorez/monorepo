---
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
---

The todos and bot screens are rebuilt for a phone first and work offline.
Each keeps what it shows in a std-toolkit Replica on this device, one per
Instance: the to-dos, and the chats with their messages. Offline, or while
the Computer or the Instance is away, they show that saved copy with how old
it is and turn writes off with the reason. An Instance's saved copy goes
only when a live list no longer has it. Todos switches Instances from its
bar and removes a to-do with a swipe. Bot lists its chats in a sidebar, a
drawer that follows the finger on a phone and a column on a wide screen,
and renames, deletes and picks the MCPs of a chat.
