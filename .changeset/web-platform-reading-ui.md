---
'@kestack/web-platform': patch
---

The new UI reads code and Markdown. Four components: Tooltip, Collapsible, Segmented control and Copy button, which copies text and says for a moment whether it worked. Two blocks: Code, source highlighted by Lezer (each language's parser loaded the first time it is drawn, code highlighted only once on screen and finished arriving) with a Diff from two texts or a patch; and Markdown, the calm Markdown moved out of the deprecated viewers, parsed a block at a time, its code through Code, pictures opening in the Gallery and videos playing in place. `ui/styles.css` adds Tailwind's typography plugin. Breaking: `ui-deprecated/viewers/markdown-viewer` is gone; use `ui/blocks/markdown`, whose `Markdown` takes the same props and `streaming`.
