---
'@kestack/connect-plugin-code': patch
'@kestack/connect-cloud': patch
'@kestack/ai-toolkit': patch
'@kestack/web-platform': patch
---

The code Plugin's Session page: its transcript opens at the end from the last page kept, pages upward and follows the harness as it writes, drawing replies in Markdown, a run of tool calls folded into one line with each call by its kind, sub-agents in their own dialog, images in the Gallery, Aside cards and turn ends with Fork. The prompt steers a running turn; Stop, the model for the next turn, Ask aside and a context ring sit beside it, and a Question panel takes its place while the harness asks. `Messages` and `LiveMessages` say the newest record read, and `WholeMessage` reads one cut Message whole. Fake mode seeds a Session of 2,000 turns, and the fake Claude streams for the prompt `stream`, through a new `{ wait }` recording entry. The chat Transcript keeps a sent message near the top when the view under it grows and the browser cuts the scroll.
