---
'@kestack/web-platform': patch
---

The new UI gets its own theme, and four components the deprecated UI had.

- **`createTheme`** in `ui/foundations`: the theme an app shows, any of the five, kept in a cookie (`ui-theme` unless `cookie` says otherwise, shared across a domain with `cookieDomain`), put on `<html>` as `data-ui-theme` before the first paint by its `Script`, and read and switched with `useTheme`, which gives `{ theme, scheme, setTheme }`. A switch reaches other tabs, and swaps every color at once with transitions off. `schemeOf` says whether a theme is light or dark. `document({ theme })` takes it, as well as the deprecated UI's.
- **`dark:`** is now generated in the foundations' tokens: it applies inside any theme whose scheme is dark, for an app's own drawing. Components never use it. On a page that also imports the deprecated UI's `global.css`, it replaces that `dark:`, which followed the `dark` class.
- **`ui/fonts.css`**: Inter and JetBrains Mono alone, for a page whose Tailwind comes from the deprecated UI. `styles.css` imports it.
- **Command** (`ui/components/command`): UI SDK's Command drawn in the tokens, a search row over a list of the rows every list shares, with the first match highlighted so Enter runs it, shortcuts drawn as a Kbd under a mouse, and `CommandDialog` for a command palette held near the top of the screen. The palette focuses its search field under a mouse and the dialog itself on touch, so no keyboard rises until the field is tapped, and a finger moves only its list, never the page behind.
- **Kbd** (`ui/components/kbd`): a key cap in the color of the text around it; `keys="mod+k"` shows ⌘K on a Mac and Ctrl+K elsewhere.
- **Badge** (`ui/components/badge`): a word in a pill, `secondary`, `outline`, `primary` or `destructive`.
- **Scroll area** (`ui/components/scroll-area`): UI SDK's ScrollArea in one element, with a thin scrollbar that shows while pointed at or scrolling; `orientation` picks the axes.
- **One dim behind every popup that holds the page still** (Popover, Select, Dialog and the drawer's sheet): black at 50% over the page blurred by 6px, its dark and its blur fading in together from sharp and clear. It was black at 40% alone. The Dialog's dim takes no pan, so a finger dragged on it never scrolls the page behind, which iOS otherwise allows.
- **Light and dark take paper's corner radius,** 6px in place of 10px, so every `rounded-*` in those themes is crisper.
- **Command's list** scrolls in a Scroll area, with its rows clear of the ends and its edges faded where there is more to scroll.
- **Tabs** answers a press mid-swipe. Pressing the tab still selected while a let-go swipe is carrying the panels away takes them back to its panel, rather than the swipe landing on the next tab and selecting it. A tab pressed past halfway to its panel now springs there too, rather than being left to a snap that could still carry the panels back.
- **Tabs** in a row that fits can be scrubbed: press anywhere on the row, by finger or mouse, and the mark comes under the pointer; a tap selects that tab. Slide sideways and it follows the whole way, between two tabs as much as on one, while the panels spring over to the tab the mark is nearest once it is past halfway, never left between two. Let go and it settles on the nearest tab, or on the one a flick was heading for, and it is selected. The page doesn't scroll while a finger is on the row, and a row too long to fit still scrolls under the finger.
