---
'@kestack/web-platform': patch
---

The new UI has a Prompt editor block, for the Composer's editor slot. `PromptEditor` holds plain text in CodeMirror, fetched once the page is up while the Composer's textarea stands in, so a long draft types as quickly as a short one. Enter sends under a mouse and starts a line on touch, as the Composer's textarea does. Triggers the caller configures, such as `/`, open a picker at the caret (UI SDK's Trigger Menu), and a picked item goes in as an atomic chip whose text is what is sent. Files pasted, dropped or picked with `PromptAttach` are handed to `onFiles`. Its text is the form's under `name`; a handle gives `text`, `insert`, `clear`, `chips` and `dropChips`.
