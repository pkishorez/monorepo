---
'@kestack/web-platform': patch
---

UI v2 starts beside the old UI, foundations first, with its colors and its type. `@kestack/web-platform/ui-v2/foundations` holds both as data: every color token under shadcn's names, each with what it is and where it is used, five themes (`light`, `dark`, `paper`, `midnight` and `forest`), and six text roles (`caption`, `label`, `body`, `lede`, `title` and `display`) set in Inter and JetBrains Mono. `@kestack/web-platform/ui-v2/foundations.css` is generated from that TypeScript by `pnpm generate`, which `pnpm build` runs first; `@kestack/web-platform/ui-v2/styles.css` adds the fonts and Tailwind for an app on UI v2 alone. A theme, the families and the text rules apply to the element marked `data-ui-theme` and everything inside it, so v2 can sit inside a page still drawn by the old UI. Every decision behind the foundations is written down in `src/ui-v2/foundations/decisions.md`. Nothing under `@kestack/web-platform/ui/` changes.
