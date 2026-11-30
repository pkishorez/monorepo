---
'@kestack/kabuki': patch
---

A root page can keep the page below: `Page.define({ pages, below: true })` makes the pages of the history entry under the one shown beside the pages shown, and its Router hands it that entry's Route as `route.below`. `Page.below(children)` reads those pages by key, so a View can draw the page below under the current one, as a swipe back reveals it. A Back to the page below lands at once. Pages that don't say `below` are unchanged.
