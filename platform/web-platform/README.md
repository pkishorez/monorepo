# @kestack/web-platform

The way to build a kestack app on Kabuki Start in one go: its UI, its PWA, and the app's Document and deploy.

## Big picture

Every kestack web app used to wire the same things by hand: the Document, the Theme, the PWA, the screens and the deploy. This Package holds them for apps on Kabuki Start, so a new app writes only its pages. Kabuki Start builds the app and knows none of this; the Web Platform is where the choices are made ([ADR 0010](../../docs/adr/0010-kabuki-start-serves-the-web-platform-decides.md)). It replaces `@kestack/ui-toolkit` and `@kestack/pwa-toolkit`.

It has three parts, told in [docs/story.md](./docs/story.md): `ui`, how every screen looks, from foundations to components to blocks ([src/ui/README.md](./src/ui/README.md)); `app`, the page around the UI, the PWA and the build; and `native`, what the device does that a page cannot. How a screen is put together is [src/ui/composition.md](./src/ui/composition.md); every look decision is [src/ui/foundations/decisions.md](./src/ui/foundations/decisions.md); touch, focus and the keyboard are [docs/touch.md](./docs/touch.md). The rest of [docs/](./docs/) has one page per module, from [app.md](./docs/app.md) and [pwa.md](./docs/pwa.md) to each block that needs more than its docs page.

An app's screen is composed from the blocks rather than given by one: a Sidebar, a Header, a Page and a Tab Bar, put where the app wants them. [examples/shells](./examples/shells) has whole layouts built that way, each a Cosmos fixture (`pnpm dev`) that says when to use it and how to adapt it. They are not exported; copy one and change it.

Why the Web Platform may break while the Toolkits keep what persists is [ADR 0006](../../docs/adr/0006-platforms-may-break-toolkits-keep-what-persists.md). It ships built `dist/` (from `vp pack`). Terms are in [CONTEXT.md](./CONTEXT.md); the PWA's decisions are in [docs/adr/](./docs/adr/).

## Install

```sh
pnpm add @kestack/web-platform @kestack/auth-toolkit react react-dom @kestack/use-gesture
pnpm add -D @tailwindcss/vite @vitejs/plugin-react
```

An app's stylesheet imports `@kestack/web-platform/ui/styles.css`, which also points Tailwind at the Package's own classes. `app/vite` bundles the Package for the server too; an app that lists `start()` and `pwa()` itself adds `@kestack/web-platform` to `ssr.noExternal`.

- `@kestack/auth-toolkit`: `./ui/blocks/account-switcher` follows its `Accounts`, by the sign-in service's cookie, or over its Sign-in fake.
- `react`, `react-dom`: every component, block and the Document render with React 19.
- `@kestack/use-gesture`: the touch gestures the Swipe Row, Sidebar, Tab Bar, Gallery, Watch and Thumb Picker blocks are built on.
- `effect` (optional): the PWA subpaths are built on it.
- `vite` (optional): needed by `./app/vite`.
- `@tailwindcss/vite`, `@vitejs/plugin-react` (optional): the Tailwind and React plugins `./app/vite` adds.
- `alchemy` and `@alchemy.run/cloudflare` (optional): the Cloudflare Website and state `./app/alchemy` deploys with.
- `@kestack/kabuki` (optional): the Start parts `./app/document`'s Document draws, the Start plugin `./app/vite` wraps, the headless PWA `./pwa` gives again, the Actor and View `./ui/blocks/account-switcher` is, and `./pwa/fake`'s Fake, made with its `Fake.make`.
- `@kestack/std-toolkit` (optional): `OnOutdated`, from its `./eschema`, which `./pwa/fake` serves.

## Exports

### `@kestack/web-platform/theme`

The theme a React app shows. Its head `Script` carries the runtime from `theme/script`; `useTheme` reads what the runtime put on `<html>` and asks it to switch.

| Export             | What it does                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `createTheme`      | Makes the app's theme from its `defaultTheme`: the `Script` for the Document's head, and `useTheme` for its `theme`, `scheme` and `setTheme`. |
| `FontPreload`      | Preloads Inter's Latin file from the head, the same file `ui/fonts.css` uses, so the first paint is already in Inter.                         |
| `themeFromCookies` | Reads the theme from a `Cookie` header string, else the fallback it is given, dark by default.                                                |
| `THEME_COOKIE`     | The cookie's name, `kui-theme`.                                                                                                               |

### `@kestack/web-platform/theme/script`

The theme for any page, with no React, such as an HTML page a Worker writes.

| Export        | What it does                                                                                                                                                                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `themeScript` | The script for a `<script>` in the head: it puts the kept theme on `<html>` before the body paints, then follows every pick made on the site and, in a frame, the theme its parent shows, and passes each change on to the page's own frames. |

### `@kestack/web-platform/ui/foundations`

The UI's foundations; its guide is [src/ui/README.md](./src/ui/README.md) and every decision behind it is in [src/ui/foundations/decisions.md](./src/ui/foundations/decisions.md). This TypeScript is the source of the foundations' CSS, which `pnpm generate` writes and `pnpm build` regenerates.

| Export                              | What it does                                                                                                                                              |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TOKEN_GROUPS`                      | Every color and the one corner radius under shadcn's names, grouped, each with its name, what it is and where it is used.                                 |
| `TOKENS`                            | Every token's name in one list, fills and the text on them, in the order the groups give them.                                                            |
| `THEME_DEFINITIONS`                 | Every theme: its name, light or dark, what it looks like, and a value for every token.                                                                    |
| `THEMES`                            | Every theme's name: `light`, `dark` and `paper`.                                                                                                          |
| `THEME_ATTRIBUTE`                   | `data-ui-theme`, which applies a theme to an element and everything inside it.                                                                            |
| `schemeOf`                          | Whether a theme is light or dark.                                                                                                                         |
| `cn`                                | Joins class names, the later winning where two set the same thing; it knows the text roles are sizes.                                                     |
| `DEVICE_SCRIPT`                     | Inline script that marks `<html>` with `data-keyboard`, `data-touch` and `data-input` before the first paint; the Document adds it.                       |
| `watchKeyboard`                     | In an app's shell, puts how much the keyboard covers on `<html>`. A browser moves the page by itself. The Document starts it.                             |
| `setKeyboard`                       | Says how much the keyboard covers; `watchKeyboard` calls it.                                                                                              |
| `useKeyboard`                       | Whether the keyboard is up, and how much it covers: `{ open, height }`.                                                                                   |
| `feedback`, `onFeedback`, `MOMENTS` | Says that a moment came, such as `sent`, and hears every one, to play an app's sounds in one place.                                                       |
| `onHaptic`                          | Hears the name of each haptic to play, one for each touch. `@kestack/plugin-haptics` listens to it; an app does not.                                      |
| `useLarge`                          | Whether the screen is `md` or wider, 48rem, where a Stack shows a panel beside its list: `true` there and `false` on a phone, following it as it changes. |
| `keyboardHeight`, `onKeyboard`      | How much the keyboard covers now, and a listener for each change, for code outside React.                                                                 |
| `TEXT_ROLES`                        | Every text role, such as `body` or `title`: its size, line height, weight, letter spacing, and where it is used.                                          |
| `FONT_FAMILIES`                     | The two families, Inter and JetBrains Mono: the stack that names each, and where each is used.                                                            |
| `INTER_FALLBACK`                    | The local Arial sized to Inter's metrics, so text set before Inter arrives moves nothing when it does.                                                    |
| `SIZES`                             | The sizes that follow the pointer, `control` to `row-2`: each one's touch and mouse height, for `h-*`, `size-*` and `min-h-*`.                            |
| `CONTROL_TEXT`                      | `text-control`: 16px on touch, so iOS doesn't zoom into a field, and 14px under a mouse.                                                                  |
| `EASINGS`                           | The three curves, `out`, `in-out` and `in`, for Tailwind's `ease-*` classes: each curve, and where it is used.                                            |
| `DURATIONS`                         | The four durations, 150, 200, 250 and 350ms, each with what it is for and where it is used.                                                               |
| `SPRING`                            | The one spring, for Motion, for anything that follows a finger.                                                                                           |
| `exitOf`                            | How long an exit takes after a given entrance: the step below it.                                                                                         |
| `LAYERS`                            | The four depths, `page`, `sticky`, `overlay` and `lifted`: each one's z-index, its `z-*` class, and what goes there.                                      |
| `STACK`                             | The one order inside a component, `z-stack`: a pile whose front is on top, each part placed by its `--stack-index`.                                       |
| `CORNERS`                           | The five corner roles, `control`, `surface`, `inset`, `card` and `sheet`, for `rounded-*`: each one's value from `--radius`, what it rounds and where.    |
| `SURFACE_GAP_PX`                    | 4: the gap a surface leaves around its rows, which a surface's corner adds to a control's.                                                                |
| `INSET_GAP_PX`                      | 8: the gap a control leaves around what it holds, which an inset's corner takes from a control's.                                                         |
| `INSET_FLOOR_PX`                    | 3: the least an inset corner is, so a small thing is never sharp.                                                                                         |
| `renderTokensCss`                   | The whole of `tokens.css`, rendered from the token list and the themes.                                                                                   |
| `renderTypeCss`                     | The whole of `type.css`, rendered from the text roles and the families.                                                                                   |
| `renderDensityCss`                  | The whole of `density.css`, rendered from the sizes and the control text: touch values, then mouse values.                                                |
| `renderMotionCss`                   | The whole of `motion.css`, rendered from the curves.                                                                                                      |
| `renderLayersCss`                   | The whole of `layers.css`, rendered from the layers: one `z-*` utility each.                                                                              |
| `renderCornersCss`                  | The whole of `corners.css`, rendered from the corner roles: one `rounded-*` utility each.                                                                 |

### `@kestack/web-platform/ui/foundations.css`

| Export            | What it does                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `foundations.css` | Every foundation's CSS: colors and themes, type, motion, the device's variants and the page's base; for a page that brings its own Tailwind. |

### `@kestack/web-platform/ui/fonts.css`

| Export      | What it does                                                                         |
| ----------- | ------------------------------------------------------------------------------------ |
| `fonts.css` | The two families, Inter and JetBrains Mono, for a page that brings its own Tailwind. |

### `@kestack/web-platform/ui/styles.css`

| Export       | What it does                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `styles.css` | The one stylesheet an app on the new UI imports: the fonts, Tailwind and its typography plugin, then the foundations. |

### `@kestack/web-platform/ui/shell.css`

| Export      | What it does                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------ |
| `shell.css` | For an app that is one fixed screen, imported after `styles.css`: the page itself never scrolls, only what is inside it. |

### `@kestack/web-platform/ui/composition.md`

| Export           | What it does                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `composition.md` | How the new UI's components combine into a screen; the docs site shows it as its Composition page. |

### `@kestack/web-platform/ui/components/*`

One path per component of the new UI, each built on UI SDK and documented on the docs site; the guide is [src/ui/README.md](./src/ui/README.md). Each row is one path, `ui/components/<name>`; every part takes `className`, added last.

| Export                                                                                                                                                                                                                                                          | What it does                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `button`: `Button`, `ButtonTitle`, `BUTTON_VARIANTS`, `BUTTON_SIZES`, `BUTTON_FLUSH`                                                                                                                                                                            | Runs an action, and shows a spinner while its click's Promise runs.                                                                                                                                                |
| `menu`: `Menu`, `MenuTrigger`, `MenuContent`, `MenuItem`, `MenuCheckboxItem`, `MenuRadioGroup`, `MenuRadioItem`, `MenuGroup`, `MenuGroupLabel`, `MenuSeparator`, `MenuSub`, `MenuSubTrigger`, `MenuSubContent`                                                  | A list of actions behind a button, opening beside it.                                                                                                                                                              |
| `context-menu`: `ContextMenu`                                                                                                                                                                                                                                   | Wraps one thing and opens its actions on a right-click or a long press, which it shows as it is held; a `MenuTrigger` inside opens the same menu, lined up with its end when `align="end"`.                        |
| `command`: `Command`, `CommandDialog`, `CommandInput`, `CommandEmpty`, `CommandList`, `CommandGroup`, `CommandGroupLabel`, `CommandItem`, `CommandItemIcon`, `CommandItemText`, `CommandShortcut`, `CommandSeparator`, `CommandPage`, `createCommandController` | A search over a list of commands; in a `CommandDialog`, a command palette.                                                                                                                                         |
| `tabs`: `Tabs`, `TabsList`, `TabsTab`, `TabsPanels`, `TabsPanel`, `createTabsController`                                                                                                                                                                        | Sections of one place; on a phone, the panels swipe. `fill` keeps the tabs in place, each panel scrolling on its own. `look="line"` underlines the tab instead of a pill, inside a drawer.                         |
| `field`: `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldSet`, `FieldLegend`, `FieldGroup`, `Label`                                                                                                                                              | A control's label, hint and error, wired to it.                                                                                                                                                                    |
| `input`: `Input`, `InputGroup`, `InputClear`, `Textarea`, `createInputController`                                                                                                                                                                               | Text typed in one line or several.                                                                                                                                                                                 |
| `select`: `Select`, `SelectLabel`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectGroupLabel`, `SelectSeparator`                                                                                                          | One value picked from a list that opens beside the box.                                                                                                                                                            |
| `checkbox`: `Checkbox`, `CheckboxGroup`, `createCheckboxController`, `createCheckboxGroupController`                                                                                                                                                            | Chosen or not, saved with a form; a group can have a "select all".                                                                                                                                                 |
| `radio-group`: `RadioGroup`, `Radio`, `createRadioGroupController`                                                                                                                                                                                              | One of a few options, all in view.                                                                                                                                                                                 |
| `switch`: `Switch`, `createSwitchController`                                                                                                                                                                                                                    | A setting on or off, applied at once.                                                                                                                                                                              |
| `slider`: `Slider`                                                                                                                                                                                                                                              | One value along a line, dragged or pressed; each step is felt, and `hasStops` draws a dot at each.                                                                                                                 |
| `popover`: `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverTitle`, `PopoverDescription`, `PopoverClose`                                                                                                                                                  | A small panel about one control, beside it; dims the page while open.                                                                                                                                              |
| `dialog`: `Dialog`, `DialogTrigger`, `DialogContent`, `DialogTitle`, `DialogDescription`, `DialogActions`, `DialogBar`, `DialogClose`                                                                                                                           | A side task over the page; `phone="drawer"` makes it a drawer on a phone, `phone="top"` hangs it from the top, clear of the keyboard. `hasClose={false}` leaves out the × where a **Done** at the thumb closes it. |
| `drawer`: `Drawer`, `DrawerTrigger`, `DrawerContent`, `DrawerTitle`, `DrawerDescription`, `DrawerActions`, `DrawerClose`                                                                                                                                        | A sheet from the bottom that a swipe down closes.                                                                                                                                                                  |
| `toast`: `Toaster`, `toast`, `createToaster`, `ToastRegion`, `Toast`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`                                                                                                                             | Short messages about what just happened; mount one `Toaster`.                                                                                                                                                      |
| `spinner`: `Spinner`, `SPINNER_SIZES`                                                                                                                                                                                                                           | Work under way, for an unknown time.                                                                                                                                                                               |
| `roll`: `Roll`                                                                                                                                                                                                                                                  | Words or an icon that change in place: the old rolls up and out, the new rolls in. `room` keeps space for the widest, so nothing beside it moves.                                                                  |
| `loader`: `Loader`                                                                                                                                                                                                                                              | A whole screen on its way: covers it until all of it is ready, then lets go. Ready within half a second, no dots; dots that did come in stay long enough to be seen.                                               |
| `iframe`: `IFrame`, `KestackLoading`, `FADE_MS`, `FALLBACK_AFTER_MS`, `FALLBACK_LEAST_MS`                                                                                                                                                                       | Another page in a box, shown once it has loaded, with a fallback at its center until then.                                                                                                                         |
| `skeleton`: `Skeleton`                                                                                                                                                                                                                                          | The shape of content while it loads.                                                                                                                                                                               |
| `empty`: `Empty`, `EmptyIcon`, `EmptyTitle`, `EmptyDescription`, `EmptyActions`                                                                                                                                                                                 | What a place shows when it has nothing yet.                                                                                                                                                                        |
| `avatar`: `Avatar`, `AVATAR_SIZES`, `initialOf`                                                                                                                                                                                                                 | A person as a circle: their picture, or the first letter of their name while there is none.                                                                                                                        |
| `badge`: `Badge`, `BADGE_VARIANTS`                                                                                                                                                                                                                              | A short label on something, such as "Beta" or "Failed".                                                                                                                                                            |
| `kbd`: `Kbd`                                                                                                                                                                                                                                                    | A key or a shortcut as a key cap, written as this platform writes it.                                                                                                                                              |
| `brand-icons`: `ClaudeIcon`, `OpenAiIcon`, `GeminiIcon`, `GrokIcon` and others                                                                                                                                                                                  | The logos of AI companies, each in its own color or that of the text around it.                                                                                                                                    |
| `scroll-area`: `ScrollArea`, `createScrollAreaController`                                                                                                                                                                                                       | A region that scrolls inside itself, with a thin scrollbar of our own.                                                                                                                                             |
| `tooltip`: `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipShortcut`, `createTooltipController`                                                                                                                                                          | A few words that name a control or add a hint, on pointing at it or focus.                                                                                                                                         |
| `collapsible`: `Collapsible`, `CollapsibleTrigger`, `CollapsiblePanel`, `createCollapsibleController`                                                                                                                                                           | A quiet line that shows and hides what is under it.                                                                                                                                                                |
| `segmented-control`: `SegmentedControl`, `SegmentedControlItem`, `createSegmentedControlController`                                                                                                                                                             | One of a few options in a row, the checked one on a pill that slides to it.                                                                                                                                        |
| `copy-button`: `CopyButton`, `TOLD_MS`                                                                                                                                                                                                                          | A Button that copies text, and says for a moment whether it worked.                                                                                                                                                |
| `resizable`: `Resizable`, `ResizablePanel`, `ResizableHandle`, `useDefaultLayout`                                                                                                                                                                               | Panes side by side or stacked, with a hairline between them that a drag moves; `useDefaultLayout` saves a Resizable's layout by its id and gives it back on the next load.                                         |
| `launcher`: `Launcher`                                                                                                                                                                                                                                          | A companion to the page, opened by a button the page places: the whole screen on a phone, in from the right and swiped right to close; a panel on the right on a desktop, resizable and grown to the window.       |

### `@kestack/web-platform/ui/blocks/*`

One path per block of the new UI: a whole interaction built from its components, documented on the docs site; the guide is [src/ui/README.md](./src/ui/README.md). Each row is one path, `ui/blocks/<name>`.

| Export                                                                                                                                                                                         | What it does                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gallery`: `Gallery`, `GalleryItem`                                                                                                                                                            | Anything on the page, opened over it to zoom, pan, turn and swipe through, flying out of its place and back.                                                                                                                                                                                                                                                                            |
| `sidebar`: `Sidebar`, `SidebarTrigger`, `SidebarClose`, `SidebarHeader`, `SidebarPanel`, `SidebarDrawer`, `SidebarContent`, `SidebarSection`, `SidebarGroup`, `SidebarLink`, `useSidebarState` | A column beside the page on a wide screen, and on a phone a drawer a swipe pulls out under the finger, opening one of five ways: over the page, pushing it, or under it as the page slides, shrinks or swings off it.                                                                                                                                                                   |
| `header`: `Header`, `HeaderTitle`, `HeaderActions`                                                                                                                                             | A screen's header: one 52px row of what the app puts in it, a hairline once something scrolls under it.                                                                                                                                                                                                                                                                                 |
| `page`: `Page`, `Dock`, `useShortcut`                                                                                                                                                          | One screen: its header, the one element that scrolls, and a dock for its one action, at the foot on a phone and in the header from `md`.                                                                                                                                                                                                                                                |
| `tab-bar`: `TabBar`, `TabBarGroup`, `TabBarItem`                                                                                                                                               | Tabs for a thumb: capsules with a pill under the current tab that a drag carries, and tabs on their own as circles; each a button or a router's link.                                                                                                                                                                                                                                   |
| `title-drawer`: `TitleDrawer`, `TitleDrawerFact`, `TitleDrawerUpdate`                                                                                                                          | A place's large title, first in its `Header`, over a line on how it is; a press opens a drawer with tabs of more about it, always of one height, and a row that says whether it is up to date, with the button to check or update.                                                                                                                                                      |
| `list`: `List`, `ListSection`, `ListItem`, `ListDot`, `ListCheck`, `ListText`, `ListTitle`, `ListCaption`, `ListChevron`, `ROW_DATA`, `rowClass`                                               | Rows edge to edge with hairlines inset to the text, sized by the pointer, and keys that run through a screen's sections.                                                                                                                                                                                                                                                                |
| `status-dot`: `StatusDot`                                                                                                                                                                      | A dot for a live state: `ready`, `busy` (breathing), `waiting`, `failed`, or `idle` as a hollow ring; dimmed while `stale`.                                                                                                                                                                                                                                                             |
| `saving`: `Saving`, `savingClass`, `NotSaved`                                                                                                                                                  | How far a change is, beside what changed: dimmed on its way, “In queue” while it waits, a check that lands once it is saved, and for a refused one a button to a Drawer with why, Discard and Try again.                                                                                                                                                                                |
| `voice-field`: `VoiceField`, `useVoiceCanvas`, `paintDots`, `pulseAt`, `dotGrid`, `soft`                                                                                                       | A field of dots that moves with a voice, from plain numbers, in the color of the text around it. The others are its parts, for an app that draws more on the same canvas.                                                                                                                                                                                                               |
| `page-message`: `PageMessage`                                                                                                                                                                  | What a whole page says when it has nothing to show: an icon, a title, a sentence, and one action or progress, each at a fixed place.                                                                                                                                                                                                                                                    |
| `stale-banner`: `StaleBanner`                                                                                                                                                                  | One sentence that what shows is a saved copy, or that a refresh failed, with an optional action.                                                                                                                                                                                                                                                                                        |
| `build-report`: `BuildReport`, `BuildTime`                                                                                                                                                     | How something's builds went: what happened, the button to build again or stop, the tool's own words when it failed, how long it took, how large it is, and the last few.                                                                                                                                                                                                                |
| `folder-picker`: `FolderPicker`                                                                                                                                                                | The folders of a computer: the way down to one, a search, and a row for each folder, with what makes it worth picking.                                                                                                                                                                                                                                                                  |
| `freshness`: `Freshness`, `freshness`                                                                                                                                                          | How long ago a time was, as a phone says it: `just now`, `4 min ago`, `yesterday`; it keeps itself current.                                                                                                                                                                                                                                                                             |
| `account-switcher`: `AccountSwitcherLive`, `AccountSwitcherView`, `AccountSwitcherRail`, `AccountSwitcherList`, `CurrentAccount`, `AccountMenu`                                                | The Account Switcher of a Kabuki app: `AccountSwitcherLive`, a Child of the root page given `maxAccounts`, follows auth-toolkit's `Accounts`; its Views are the header's slot, a rail's foot and a list for a Drawer; `CurrentAccount` is what the root page Provides every page; `AccountMenu` is the menu alone, from plain data.                                                     |
| `stack`: `Stack`, `StackScreen`, `StackNext`, `StackBack`, `StackOver`, `useStackOpen`                                                                                                         | A screen and the one opened from it. On a phone it slides in from the right and a swipe right closes it, a swipe left brings back one that was kept; from `md` it is a whole page, or a panel beside the first. Esc goes back.                                                                                                                                                          |
| `trail`: `Trail`, `TrailScreen`, `TrailNext`, `TrailBack`, `useTrailOpen`                                                                                                                      | Screens opened one from another, level after level. On a phone it is a Stack, where a swipe left brings back one that was kept; from `md` the newest is the largest, the earlier ones lie smaller behind it, and the cursor on one slides the later ones aside. How it behaves is in [docs/trail.md](./docs/trail.md).                                                                  |
| `settle`: `Settle`                                                                                                                                                                             | Things in a column that come, go and change places in view: a new one falls into place, one taken out goes at once, and the others slide to where they belong. Each child has a `key`. A `List` does it for its rows with `settles`.                                                                                                                                                    |
| `swipe-row`: `SwipeRow`                                                                                                                                                                        | A row one finger swipes aside, left or right, showing what it does behind it; past 40% of its width or on a flick it slides out and closes its gap, or with `returns` springs back to rest, for what is not a delete. A mouse never swipes it.                                                                                                                                          |
| `watch`: `Watch`                                                                                                                                                                               | A video's own page, the video pinned at the top and its details scrolling under it, which a swipe down, its chevron or Escape shrinks into a mini player that keeps the same video playing; a press or a swipe up opens it again.                                                                                                                                                       |
| `thumb-picker`: `ThumbPicker`                                                                                                                                                                  | Two fingers walk a tree of places: the left thumb held still, another finger swipes; up and down move, right opens, left goes back, lifting goes.                                                                                                                                                                                                                                       |
| `code`: `Code`, `Diff`, `diffLines`, `hunksOf`, `parsePatch`, `countOf`, `languageOf`                                                                                                          | Source highlighted by Lezer once on screen and finished, with a copy button; a change to a file as a diff, from the text before and after or a patch.                                                                                                                                                                                                                                   |
| `markdown`: `Markdown`, `blocksOf`, `listsApart`                                                                                                                                               | Calm prose from Markdown, parsed a block at a time; code through `Code`, pictures in the Gallery, videos in place.                                                                                                                                                                                                                                                                      |
| `chat`: `Transcript`, `Message`, `MessageActions`, `Writing`, `Activity`, `Composer`, `ComposerFrame`, `ComposerTextarea`                                                                      | A conversation: thousands of messages drawn a few at a time, opening at the end, paging older ones in above and following a reply there until the reader scrolls, and never moving what is read; one quiet `Activity` line; a message’s frame; and the composer with an editor, attachments, chips and Send or Stop; `ComposerFrame` is the form alone, for a composer drawn by an app. |
| `prompt-editor`: `PromptEditor`, `PromptAttach`                                                                                                                                                | Where a prompt is written, in the Composer: plain text in CodeMirror, fetched once the page is up; a character such as `/` opens a picker at the caret whose pick goes in as a chip; files pasted, dropped or attached are handed on.                                                                                                                                                   |

### `@kestack/web-platform/plugins`

What a plugin package builds on; see [docs/plugins.md](../../docs/plugins.md).

| Export                            | What it does                                                                                                                                                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform`                        | Where the page runs: `{ _tag: 'IosApp' }`, `{ _tag: 'AndroidApp' }`, `{ _tag: 'DesktopApp', os }`, `{ _tag: 'Pwa', device }` or `{ _tag: 'Browser', device }`, read before any script. Match it with Effect's `Match.valueTags`. |
| `Platform`, `Device`, `DesktopOs` | Schemas of that answer and its parts: devices `iphone`, `android`, `mac`, `windows`, `linux`, `chromebook`, `other`; desktop OSes `macos`, `windows`, `linux`.                                                                   |
| `nativePlugin`                    | The shell's own half of a plugin, made once: Capacitor's native one or the desktop shell's; none in a browser or an app built without it.                                                                                        |
| `desktopBridge`                   | The desktop shell's `kestackShell` bridge, when the page runs inside it.                                                                                                                                                         |
| `DesktopPluginError`              | The Error a desktop plugin's refusal becomes, keeping its `code`.                                                                                                                                                                |

### `@kestack/web-platform/plugins/node`

| Export                 | What it does                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `pluginHalves`         | The `worker` or `desktop` half of every plugin an app depends on (directly or transitively), as specifiers. |
| `pluginPackages`       | Metadata for every plugin package in an app's dependency tree: its version and native requirements.         |
| `nativePluginVersions` | The version of each native plugin an app carries: those with a Capacitor or desktop half.                   |

### `@kestack/web-platform/shell`

| Export           | What it does                                                     |
| ---------------- | ---------------------------------------------------------------- |
| `parseShellPath` | The in-app path a link the shell was opened with names, if any.  |
| `shellOpens`     | The links the shell is opened with, as a stream of in-app paths. |

### `@kestack/web-platform/config`

| Export      | What it does                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
| `defineApp` | Checks and hands back what an app is, in its `app.config.ts`: id, name, url, and its `mobile` and `desktop` parts. |

### `@kestack/web-platform/manifest`

What a build of the website is. An app's updates are
`@kestack/plugin-web-update`'s `WebUpdate`, and the native app around it
`@kestack/plugin-app-update`'s `AppUpdate`
([ADR 0031](../../docs/adr/0031-a-native-app-updates-its-own-copy-of-the-website.md)).

| Export          | What it does                                                                                                                                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppManifest`   | The schema of `/__manifest.json`, which `app()` writes for an app with an `app.config.ts`: its id, version, build time, every file with its sha256 and size, the `entry` that opens every page, and each native plugin's version. |
| `MANIFEST_PATH` | `/__manifest.json`.                                                                                                                                                                                                               |
| `ManifestFile`  | One file of the manifest: its path, sha256 and size.                                                                                                                                                                              |

### `@kestack/web-platform/app/website`

For the native builds, in Node.

| Export        | What it does                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `copyWebsite` | Copies the website built in `dist` into a native app's folder: what the manifest lists, the manifest, and its `entry` again as `index.html`. Answers the manifest. |

### `@kestack/web-platform/pwa`

The PWA on the page: the prompts drawn here, and Kabuki's headless PWA (`@kestack/kabuki/pwa` and `@kestack/kabuki/react/pwa`) given again beside them, so an app imports one path. The Service Worker is `@kestack/kabuki/pwa/worker`'s; how it works is in [Kabuki's docs/pwa.md](../../foundation/kabuki/docs/pwa.md).

| Export                  | What it does                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PwaHead`               | The PWA's head tags for a Kabuki Start Document's `head`: the manifest link, the Apple icon and title, the Splash and the Build ID.                          |
| `Pwa`                   | Around the app in the Document, in a browser only: registers the worker, shows the Update Prompt, and offers install once. A native app registers no worker. |
| `PwaProvider`           | Registers the worker after mount and gives `usePwa` its Status; `Pwa` renders it.                                                                            |
| `pwaHead`               | Head tags: manifest link, Apple icon, and meta tags for the Build ID, build time and commit.                                                                 |
| `pwaName`               | The app's name, as `pwa({ name })` gave it to the manifest.                                                                                                  |
| `pwaIncluded`           | Whether this build is a PWA: `false` when it was built with `noPwa()`.                                                                                       |
| `usePwa`                | The Status with `checkForUpdate` and `applyUpdate` (`Unsupported` before mount), and the page's `version`.                                                   |
| `updateToNewest`        | Once per page load, from anywhere: checks for a newer build and applies it once downloaded, so every page reloads into it.                                   |
| `clearRuntimeCache`     | Deletes every Runtime Cache; works outside `PwaProvider`, for example in sign-out.                                                                           |
| `UpdatePrompt`          | Persistent toast while an update is ready; accepting it reloads every page into it.                                                                          |
| `splashHead`            | The iOS startup image tags, one per screen iOS matches.                                                                                                      |
| `splashScreens`         | Each splash image's size, its `/splash/<w>x<h>.png` path, and the screen it is for, for an app to draw them.                                                 |
| `useInstall`            | Install state with `prompt` and `dismiss` (remembered 30 days); call it in the root to catch the browser's offer.                                            |
| `InstallPrompt`         | A Drawer from the bottom on small screens, a corner card on larger ones, manual steps on iOS Safari.                                                         |
| `Install`               | The Effect service behind `useInstall`, with its `layer`.                                                                                                    |
| `InstallState`          | Tagged enum `Unsupported`, `Available`, `ManualIos`, `Installed`, `Dismissed`.                                                                               |
| `IosSteps`              | The Share, then Add to Home Screen steps `InstallPrompt` shows on iOS Safari, for an app's own install screen.                                               |
| `isIosSafari`           | Whether a `navigator` is Safari on iOS or iPadOS, where install has no API and only those steps work.                                                        |
| `useOnline`             | Whether the browser is online; `true` before mount.                                                                                                          |
| `OfflineIndicator`      | "You're offline" pill in a live region, stacked above sheets.                                                                                                |
| `Online`                | The Effect service behind `useOnline`, with its `layer`.                                                                                                     |
| `useDisplayMode`        | The display mode, such as `browser` or `standalone`; `browser` before mount.                                                                                 |
| `DisplayMode`           | The Effect service behind `useDisplayMode`, with its `layer`.                                                                                                |
| `useStoragePersistence` | Persisted flag with `persist` and `estimate`; `null` while unknown.                                                                                          |
| `StoragePersistence`    | The Effect service behind `useStoragePersistence`, with its `layer`.                                                                                         |

### `@kestack/web-platform/pwa/fake`

The New build fake, for an app's fake mode, where no service worker runs: the builds a deploy puts out, as the page's PWA sees them. It carries `kestack-fake`, so a production build that brings it in fails.

| Export     | What it does                                                                                                                                                                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `newBuild` | The Fake, for `FakeWorld.make` (`@kestack/kabuki/fake`): its state says whether a newer build is out, none at first; its control `PutOutNewerBuild` puts one out. Its Layer gives std-toolkit's `OnOutdated`: asked once per page load, it waits for a newer build, says so on the page, and reloads into it. |

### `@kestack/web-platform/app/vite`

| Export          | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app`           | Every Vite plugin a kestack app needs: Tailwind, React and Kabuki Start (`start()` from `@kestack/kabuki/react/start/vite`) with its PWA (`pwa: false` for none), given the worker halves of the app's Shell Plugins, and Start's own options: `app`, `static`, `site`, `cdn`, `base`. Under `vite dev` it pipes a Kabuki Session's socket at `/__devtools/kabuki/connect` from a page of its own site to the DevTools Server (`devtools`, `http://127.0.0.1:14400` by default, `false` for none), nothing else of DevTools, and it fails any build that carries a fake (`kestack-fake`), a lazy chunk too. |
| `devtools`      | Only the DevTools pipe of `app`, given the DevTools Server's address: for a page served by plain Vite, such as a Connect Plugin's fake-mode playground, so DevTools can reach it.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `writeManifest` | Writes `/__manifest.json` as `app` does, for a site on plain Vite that ships as a native app: `pwa(options, { written: writeManifest })`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### `@kestack/web-platform/app/document`

| Export     | What it does                                                                                                                                                                                                                                                                                                         |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `document` | `{ document, around }` to spread into `Start.app`: the Document, Start's head and scripts, Inter preloaded, the Theme and the device marked before the first paint, the PWA's head tags and the app's own head; and `around`, the PWA and its prompts around the app inside `#root`, outside the app's own `around`. |

### `@kestack/web-platform/app/alchemy`

| Export              | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Site`              | A Kabuki Start app as a Cloudflare Website: on its domain on a deployed Stage, on Portless's port under `alchemy dev`; `assets: 'static'` for the files alone with the App Shell for any other path, `'pages'` for the files alone with `404.html` for any other path, `'worker-first'` for a Worker before every path but `/assets/*`. `testZone` is the domain of every deployed Stage but `prod`, so none of them shares production's cookies. |
| `State`             | Where alchemy keeps a Stack's state: Cloudflare's state store for a deployed Stage, `.alchemy/state` on disk for anyone's own.                                                                                                                                                                                                                                                                                                                    |
| `where`             | Where the Stage being run serves the site and its API Workers, once it is checked it may be run.                                                                                                                                                                                                                                                                                                                                                  |
| `isDeployedStage`   | Whether a Stage reaches the world: `prod`, `staging`, `demo` or a pull request's `prN`.                                                                                                                                                                                                                                                                                                                                                           |
| `assertStageIsSafe` | Refuses a deployed Stage unless `ALLOW_DEPLOY=true`.                                                                                                                                                                                                                                                                                                                                                                                              |
| `portlessPort`      | The `PORT` `portless run` gives `pnpm dev`; throws when there is none.                                                                                                                                                                                                                                                                                                                                                                            |
| `backend`           | A backend Worker's `build`: anywhere but `alchemy dev`, failing if it carries a fake (`kestack-fake`).                                                                                                                                                                                                                                                                                                                                            |

## Usage

### A kestack app

An app writes its Routes, its Vite config, its `src/app.tsx` and its `alchemy.run.ts`; the Web Platform gives the rest, and the app is a PWA. Lifted from `apps/hybrid`.

```tsx
// vite.config.ts
plugins: [app({ name: 'Hybrid' })],

// src/app.tsx
export default Start.app({
  routed: App, // Router.mount(routes, { … })
  name: 'hybrid',
  layer,
  ...document({ theme: Theme, head: <link rel="icon" href="/favicon.svg" /> }),
});

// alchemy.run.ts
export default Stack('Hybrid', { providers, state: State }, Site({ host: 'hybrid', zone: 'kishore.app', assets: 'static' }));
```

- Start builds the client, the App Shell and any static page; the PWA then writes `sw.js`, `manifest.webmanifest` and its `_headers` lines. The worker entry is the app's `src/sw.ts` if it has one, or a built-in one.
- `name` is all the manifest needs: its colors are the default Theme's, and its icons are `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `apple-touch-icon.png` in `public/`; the build warns about any that is missing. `pwa: { manifest }` overrides any field. The Install Prompt is titled with the name, and iOS labels the home-screen icon with `short_name`, else `name`.
- `pwa: { splash: true }` lists the iOS startup images, `/splash/<w>x<h>.png` for each of `splashScreens`, which the app draws into `public/`. It turns on `apple-mobile-web-app-capable`, which iOS shows them only with; the Status Bar Surface keeps the status bar on the Theme.
- The worker precaches the build's assets and the App Shell, `/_shell.html`, and answers every page navigation with it, without the network ([ADR 0013](../../docs/adr/0013-the-service-worker-answers-every-page-with-the-app-shell.md)). The app starts in it at the page's URL and loads that Route's Static Data, which the worker reads stale-while-revalidate, so a page seen once opens whole offline ([ADR 0014](../../docs/adr/0014-the-service-worker-keeps-the-static-data.md)). Data for one visitor is the app's to read, through Replica.
- `pwa: { plugins: ['@acme/downloads/worker'] }` adds to the worker: the built-in entry imports each specifier's default export, a `WorkerPlugin` with a `name` and a `start(global)` that adds its own listeners, and passes them all to `runServiceWorker({ plugins })` from `@kestack/kabuki/pwa/worker` ([ADR 0008](./docs/adr/0008-service-worker-plugins-are-module-specifiers.md)). `app()` adds the worker halves of the app's Shell Plugins. The worker never answers another origin's requests unless a `strategies` rule names that origin, so a large or ranged download elsewhere goes straight to the network.
- In `vite dev` the worker is off unless `pwa: { dev: true }`. `pwa: { enabled: false }` builds the Kill Switch, and `pwa: false` makes the app no PWA at all. Paths under `neverCache` (default `/api/auth/`), non-GET requests and `navigation.denylist` never reach the caches, and a navigation to a path with a file extension, or under `/_kabuki/` or `/_data/`, goes to the network.
- While an update waits, every page is still this build's App Shell, so all stay on one Build ID until the user accepts.
- `Site` takes what the app adds, such as `env`, from a function given where the Stage serves; app-specific Workers stay in the app.

### What the Document puts before the first paint

`document({ theme })` draws Start's head and scripts with the Web Platform's look, and its `around` option wraps the app, as `apps/hybrid` wraps it in Kabuki's devtools. `prompts: { update: 'reload', install: 'off' }` reloads into a new version as soon as it is ready and never offers install, as `apps/docs` does. It takes an update once per build in a tab: a page that comes back still on the build it updated from, because the new worker never took over, keeps running instead of reloading again, and says so in the console.

```css
/* src/styles.css */
@import '@kestack/web-platform/ui/styles.css';
```

- Text never moves when Inter arrives. `FontPreload` asks for Inter's Latin
  file before the first paint, and it is the very file `ui/fonts.css`
  declares, since the app's bundler gives one file one URL. If the file is
  late, text is set in `Inter Fallback`, Arial sized to Inter's metrics, which
  the Theme's sans family names next, so the swap changes the letters' shapes
  but moves nothing.
- The Theme's script sets light or dark on `<html>` before the body paints,
  and the device script sets `data-keyboard` and `data-touch` for the
  `keyboard:` and `touch:` variants.
- `head` adds the app's own tags, such as icons, after the Web Platform's
  and the PWA's. The same rule holds for any other web font: preload the file the first
  paint needs, and give it a fallback whose metrics match.
