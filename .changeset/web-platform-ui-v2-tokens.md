---
'@kestack/web-platform': patch
---

UI v2 starts beside the old UI, foundations first, with its tokens. `@kestack/web-platform/ui-v2/tokens` is every token under shadcn's names as data, each with what it is and where it is used, and five themes: `light`, `dark`, `paper`, `midnight` and `forest`. `@kestack/web-platform/ui-v2/tokens.css` is generated from that TypeScript by `pnpm generate`, which `pnpm build` runs first; `@kestack/web-platform/ui-v2/styles.css` adds Tailwind for an app on UI v2 alone. A theme applies to the element marked `data-ui-theme` and everything inside it, so v2 can sit inside a page still drawn by the old UI. Nothing under `@kestack/web-platform/ui/` changes.
