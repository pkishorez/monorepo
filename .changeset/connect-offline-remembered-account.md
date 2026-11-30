---
'@kestack/connect-cloud': patch
'@kestack/connect-plugin-todos': patch
'@kestack/connect-plugin-bot': patch
'@kestack/web-platform': patch
---

The App opened offline shows what the phone saved again. While the Auth
Worker cannot be reached it takes the Account last signed in on this device
as signed in, so it opens that Account's saved copy instead of the
signed-out page, and the Todos pick is kept with that Account rather than
with nobody. Todos' Instance picker says a Computer is offline only while
the phone itself is online; offline it shows each Instance's last Status.
Bot keeps a tool's name whole and shortens the Instance it ran on instead.

`@kestack/web-platform/ui/blocks/stack`: `StackBack` shortens a long label
with an ellipsis and keeps its chevron, where it pushed the chevron off the
screen.
