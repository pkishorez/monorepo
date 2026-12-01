---
'@kestack/web-platform': patch
---

`MarkdownViewer` reads calmly out of the box: 16px text on a 1.7 line, paragraphs 20px apart, list items 10px apart, regular-weight heads a step or two above the body with more space above than below, muted list markers hanging in a 44px gutter, and links in full ink with a thin underline that turns solid on hover. A list item right under a paragraph line now starts a list, so an LLM's "**Label**" followed by "2. …" no longer runs together, and streaming never redraws the text above. Links to other sites open in a new tab. Code blocks keep their dark colors under the app's own theme attribute.
