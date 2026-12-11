# @kestack/web-platform

The way to build a kestack app on Kabuki Start in one go: its UI, its PWA, Recipes for whole features, and the app's Document and deploy.

## Big picture

Every kestack web app used to wire the same things by hand: the Document, the Theme, the PWA, the screens and the deploy. This Package holds them for apps on Kabuki Start, so a new app writes only its pages. Kabuki Start serves the app and knows none of this; the Web Platform is where the choices are made ([ADR 0010](../../docs/adr/0010-kabuki-start-serves-the-web-platform-decides.md)). It replaces `@kestack/ui-toolkit` and `@kestack/pwa-toolkit`.

It has five modules, each depending only on the ones before it:

- `ui`: the new UI, foundations first, then components, then blocks; see [src/ui/README.md](./src/ui/README.md).
- `theme`: the theme a page shows, kept in one cookie for the whole site and followed by every page and frame on it. `theme` is `createTheme` for a React app; `theme/script` is the script alone, for any page.
- `ui-deprecated`: the UI apps draw with until they move to `ui`: `ui-deprecated/theme`, `ui-deprecated/input` (device, gestures, sounds), `ui-deprecated/components/*` and the viewers built from them, `ui-deprecated/viewers/*`.
- `pwa`: the app installable, opening without the network and updated in place. `pwa/vite` builds the worker and manifest, `pwa/worker` runs in the worker, and `pwa` is the page's side: `PwaHead`, `Pwa`, the Update and Install Prompts and the Extras. `pwa/fake` is the New build fake, for fake mode.
- `recipes/*`: whole features built from `ui-deprecated`: the Account Switcher, Local sign-in, Kabuki's Devtools, swipe rows, an image viewer, and the touch layers that keep a Drawer and its field above the on-screen keyboard.
- `app`: putting it together: `app/vite` is the one Vite plugin an app lists, `app/document` the Document it passes to `Start.app`, and `app/alchemy` how it is deployed on its Stages.

An app's screen is composed from the blocks rather than given by one: a Sidebar, a Header, a Page and a Tab Bar, put where the app wants them. [examples/shells](./examples/shells) has whole layouts built that way, each a Cosmos fixture (`pnpm dev`) that says when to use it and how to adapt it: sidebar and header, tabs on a phone and a rail on a desktop, header only, and a sidebar with tabs. They are not exported; copy one and change it.

Why the Web Platform may break while the Toolkits keep what persists is [ADR 0006](../../docs/adr/0006-platforms-may-break-toolkits-keep-what-persists.md). It ships built `dist/` (from `vp pack`). Terms are in [CONTEXT.md](./CONTEXT.md); the PWA's decisions are in [docs/adr/](./docs/adr/).

## Install

```sh
pnpm add @kestack/web-platform @kestack/auth-toolkit react react-dom @kestack/use-gesture
pnpm add -D @tailwindcss/vite @vitejs/plugin-react
```

An app's stylesheet imports `@kestack/web-platform/ui-deprecated/theme/global.css`, which also points Tailwind at the Package's own classes. `app/vite` bundles the Package for the server too; an app that lists `start()` and `pwa()` itself adds `@kestack/web-platform` to `ssr.noExternal`.

- `@kestack/auth-toolkit`: `./recipes/account-switcher` follows its `Accounts`, by the sign-in service's cookie, or over its Sign-in fake.
- `react`, `react-dom`: every component, Recipe and the Document render with React 19.
- `@kestack/use-gesture`: the touch gestures `./ui-deprecated/input` passes through, and that swipe rows, the image viewer, the touch layers and the Sidebar, Tab Bar, Gallery and Thumb Picker blocks are built on.
- `effect` (optional): the PWA subpaths and the diff and source viewers are built on it.
- `vite` (optional): needed by `./pwa/vite` and `./app/vite`.
- `@tailwindcss/vite`, `@vitejs/plugin-react` (optional): the Tailwind and React plugins `./app/vite` adds.
- `alchemy` and `@alchemy.run/cloudflare` (optional): the Cloudflare Website and state `./app/alchemy` deploys with.
- `laymos` (optional): the file diff and change types the diff, git-changes and source-explorer viewers read.
- `use-effect-ts` (optional): runs `./ui-deprecated/viewers/source-explorer`'s loaders inside React.
- `@kestack/kabuki` (optional): the Start parts `./app/document`'s Document draws, the Start app `./pwa/vite` builds beside, the Actor and View `./recipes/account-switcher` is, and `./pwa/fake`'s Fake, made with its `Fake.make`.
- `@kestack/std-toolkit` (optional): `OnOutdated`, which `./pwa/fake` serves.

## Exports

### `@kestack/web-platform/ui-deprecated/theme`

| Export             | What it does                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `createTheme`      | Makes the app's Theme: `useTheme`, the head `Script` that sets it before paint, and the `StatusBar` strip.              |
| `FontPreload`      | Preloads Inter's Latin file from the head, the same file `font-inter.css` uses, so the first paint is already in Inter. |
| `themeFromCookies` | Reads the Theme from a `Cookie` header string; dark when it is missing or unknown.                                      |
| `THEME_COOKIE`     | The cookie's name, `kui-theme`.                                                                                         |

### `@kestack/web-platform/ui-deprecated/theme/*.css`

| Export           | What it does                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `global.css`     | The one stylesheet to import: Tailwind, the tokens, the `dark`, `keyboard:` and `touch:` variants, and the rest.          |
| `theme.css`      | The design tokens as Tailwind theme variables; included by `global.css`.                                                  |
| `sources.css`    | Points Tailwind at the Package's built components, form, Recipes, client and PWA; included by `global.css`.               |
| `typography.css` | The Tailwind typography plugin; included by `global.css`.                                                                 |
| `shiki.css`      | Dark-theme colors and diff line marks for highlighted code; included by `global.css`.                                     |
| `font-inter.css` | Inter and JetBrains Mono as variable fonts, and `Inter Fallback` sized to Inter's metrics; import it beside `global.css`. |

### `@kestack/web-platform/ui-deprecated/components/*`

Owned shadcn copies on Base UI, one subpath per file, such as `@kestack/web-platform/ui-deprecated/components/button`.

| Export                                                                                                                                                                                                                                                                                                   | What it does                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `accordion`: `Accordion`, `AccordionItem`, `AccordionTrigger`, `AccordionContent`                                                                                                                                                                                                                        | Sections that expand and collapse.                                                             |
| `alert-dialog`: `AlertDialog` and its `Trigger`, `Content`, `Header`, `Footer`, `Title`, `Description`, `Media`, `Action`, `Cancel`, `Overlay`, `Portal`                                                                                                                                                 | A modal that asks to confirm or cancel.                                                        |
| `alert`: `Alert`, `AlertTitle`, `AlertDescription`, `AlertAction`                                                                                                                                                                                                                                        | An inline message box.                                                                         |
| `aspect-ratio`: `AspectRatio`                                                                                                                                                                                                                                                                            | Keeps its content at one width-to-height ratio.                                                |
| `attachment`: `Attachment`, `AttachmentGroup`, `AttachmentMedia`, `AttachmentContent`, `AttachmentTitle`, `AttachmentDescription`, `AttachmentActions`, `AttachmentAction`, `AttachmentTrigger`                                                                                                          | A file attachment card with its state and actions.                                             |
| `avatar`: `Avatar`, `AvatarImage`, `AvatarFallback`, `AvatarGroup`, `AvatarGroupCount`, `AvatarBadge`                                                                                                                                                                                                    | A user's picture or initials, alone or stacked.                                                |
| `badge`: `Badge`, `badgeVariants`                                                                                                                                                                                                                                                                        | A small label, and its classes for other elements.                                             |
| `breadcrumb`: `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator`, `BreadcrumbEllipsis`                                                                                                                                                          | The path to the current page.                                                                  |
| `bubble`: `BubbleGroup`, `Bubble`, `BubbleContent`, `BubbleReactions`                                                                                                                                                                                                                                    | Chat bubbles with reactions.                                                                   |
| `button-group`: `ButtonGroup`, `ButtonGroupSeparator`, `ButtonGroupText`, `buttonGroupVariants`                                                                                                                                                                                                          | Buttons joined into one control.                                                               |
| `button`: `Button`, `buttonVariants`                                                                                                                                                                                                                                                                     | A button, and its classes for links that look like one.                                        |
| `calendar`: `Calendar`, `CalendarDayButton`                                                                                                                                                                                                                                                              | A month grid for picking dates, on react-day-picker.                                           |
| `card`: `Card`, `CardHeader`, `CardFooter`, `CardTitle`, `CardAction`, `CardDescription`, `CardContent`                                                                                                                                                                                                  | A bordered surface with header, body and footer.                                               |
| `carousel`: `Carousel`, `CarouselContent`, `CarouselItem`, `CarouselPrevious`, `CarouselNext`, `useCarousel`                                                                                                                                                                                             | Slides that scroll sideways, on Embla.                                                         |
| `chart`: `ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`, `ChartStyle`                                                                                                                                                                                      | Recharts wrapped with the Theme's colors.                                                      |
| `checkbox`: `Checkbox`                                                                                                                                                                                                                                                                                   | A checkbox.                                                                                    |
| `collapsible`: `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent`                                                                                                                                                                                                                                 | One region that opens and closes.                                                              |
| `combobox`: `Combobox`, `ComboboxInput`, `ComboboxContent`, `ComboboxList`, `ComboboxItem`, `ComboboxGroup`, `ComboboxLabel`, `ComboboxCollection`, `ComboboxEmpty`, `ComboboxSeparator`, `ComboboxChips`, `ComboboxChip`, `ComboboxChipsInput`, `ComboboxTrigger`, `ComboboxValue`, `useComboboxAnchor` | A text input that filters a list, with single or chip selection.                               |
| `command`: `Command`, `CommandDialog`, `CommandInput`, `CommandList`, `CommandEmpty`, `CommandGroup`, `CommandItem`, `CommandShortcut`, `CommandSeparator`                                                                                                                                               | A searchable command list, inline or in a dialog, on cmdk.                                     |
| `context-menu`: `ContextMenu` and its `Trigger`, `Content`, `Item`, `CheckboxItem`, `RadioGroup`, `RadioItem`, `Label`, `Separator`, `Shortcut`, `Group`, `Portal`, `Sub`, `SubTrigger`, `SubContent`                                                                                                    | A menu opened by right-click or long press.                                                    |
| `dialog`: `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose`, `DialogOverlay`, `DialogPortal`                                                                                                                                 | A modal window.                                                                                |
| `direction`: `DirectionProvider`, `useDirection`                                                                                                                                                                                                                                                         | Sets and reads left-to-right or right-to-left for the components inside.                       |
| `drawer`: `Drawer`, `DrawerTrigger`, `DrawerContent`, `DrawerTitle`, `DrawerDescription`, `DrawerActions`, `DrawerClose`                                                                                                                                                                                 | A Dialog that is always a drawer on a phone: a sheet from the bottom that a swipe down closes. |
| `dropdown-menu`: `DropdownMenu` and its `Trigger`, `Content`, `Item`, `CheckboxItem`, `RadioGroup`, `RadioItem`, `Label`, `Separator`, `Shortcut`, `Group`, `Portal`, `Sub`, `SubTrigger`, `SubContent`                                                                                                  | A menu opened from a button.                                                                   |
| `empty`: `Empty`, `EmptyHeader`, `EmptyTitle`, `EmptyDescription`, `EmptyContent`, `EmptyMedia`                                                                                                                                                                                                          | What a screen shows when it has nothing yet.                                                   |
| `field`: `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldGroup`, `FieldLegend`, `FieldSeparator`, `FieldSet`, `FieldContent`, `FieldTitle`                                                                                                                                                | A form control with its label, hint and error.                                                 |
| `google-button`: `GoogleButton`                                                                                                                                                                                                                                                                          | Google's own sign-in button, from auth-toolkit, with its own font.                             |
| `hover-card`: `HoverCard`, `HoverCardTrigger`, `HoverCardContent`                                                                                                                                                                                                                                        | A card shown while pointing at a link.                                                         |
| `input-group`: `InputGroup`, `InputGroupAddon`, `InputGroupButton`, `InputGroupText`, `InputGroupInput`, `InputGroupTextarea`                                                                                                                                                                            | An input or textarea with text, icons or buttons attached.                                     |
| `input-otp`: `InputOTP`, `InputOTPGroup`, `InputOTPSlot`, `InputOTPSeparator`                                                                                                                                                                                                                            | A one-time code entered one character per box.                                                 |
| `input`: `Input`                                                                                                                                                                                                                                                                                         | A text input.                                                                                  |
| `item`: `Item`, `ItemMedia`, `ItemContent`, `ItemActions`, `ItemGroup`, `ItemSeparator`, `ItemTitle`, `ItemDescription`, `ItemHeader`, `ItemFooter`                                                                                                                                                      | A list row with media, text and actions.                                                       |
| `kbd`: `Kbd`, `KbdGroup`                                                                                                                                                                                                                                                                                 | Keyboard keys as they read on the device.                                                      |
| `label`: `Label`                                                                                                                                                                                                                                                                                         | A form label.                                                                                  |
| `marker`: `Marker`, `MarkerIcon`, `MarkerContent`, `markerVariants`                                                                                                                                                                                                                                      | A short line of status text with an icon.                                                      |
| `menubar`: `Menubar` and its `Menu`, `Trigger`, `Content`, `Item`, `CheckboxItem`, `RadioGroup`, `RadioItem`, `Label`, `Separator`, `Shortcut`, `Group`, `Portal`, `Sub`, `SubTrigger`, `SubContent`                                                                                                     | A desktop-style menu bar.                                                                      |
| `message-scroller`: `MessageScrollerProvider`, `MessageScroller`, `MessageScrollerViewport`, `MessageScrollerContent`, `MessageScrollerItem`, `MessageScrollerButton`, `useMessageScroller`, `useMessageScrollerScrollable`, `useMessageScrollerVisibility`                                              | A chat list that stays at the newest message and offers a jump back to it.                     |
| `message`: `MessageGroup`, `Message`, `MessageAvatar`, `MessageContent`, `MessageHeader`, `MessageFooter`                                                                                                                                                                                                | One chat message with its sender.                                                              |
| `native-select`: `NativeSelect`, `NativeSelectOption`, `NativeSelectOptGroup`                                                                                                                                                                                                                            | The browser's own select, styled.                                                              |
| `navigation-menu`: `NavigationMenu` and its `List`, `Item`, `Trigger`, `Content`, `Link`, `Indicator`, `Positioner`, `navigationMenuTriggerStyle`                                                                                                                                                        | Site navigation with dropdown panels.                                                          |
| `pagination`: `Pagination`, `PaginationContent`, `PaginationItem`, `PaginationLink`, `PaginationPrevious`, `PaginationNext`, `PaginationEllipsis`                                                                                                                                                        | Page number links.                                                                             |
| `popover`: `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverHeader`, `PopoverTitle`, `PopoverDescription`                                                                                                                                                                                          | Content floating next to its trigger.                                                          |
| `progress`: `Progress`, `ProgressTrack`, `ProgressIndicator`, `ProgressLabel`, `ProgressValue`                                                                                                                                                                                                           | A progress bar.                                                                                |
| `questionnaire`: `Questionnaire` and its `Item`, `Title`, `Description`, `Choices`, `Choice`, `ChoiceDescription`, `Input`, `Error`, `Progress`, `Actions`, `Previous`, `Next`, `Skip`, `Submit`                                                                                                         | A form asked one question at a time.                                                           |
| `radio-group`: `RadioGroup`, `RadioGroupItem`                                                                                                                                                                                                                                                            | One choice out of several.                                                                     |
| `resizable`: `ResizablePanelGroup`, `ResizablePanel`, `ResizableHandle`                                                                                                                                                                                                                                  | Panels the user resizes by dragging.                                                           |
| `scroll-area`: `ScrollArea`, `ScrollBar`                                                                                                                                                                                                                                                                 | A scrolling region with styled scrollbars.                                                     |
| `select`: `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectGroup`, `SelectLabel`, `SelectItem`, `SelectSeparator`, `SelectScrollUpButton`, `SelectScrollDownButton`                                                                                                                     | A styled select.                                                                               |
| `separator`: `Separator`                                                                                                                                                                                                                                                                                 | A line between content.                                                                        |
| `skeleton`: `Skeleton`                                                                                                                                                                                                                                                                                   | A placeholder while content loads.                                                             |
| `slider`: `Slider`                                                                                                                                                                                                                                                                                       | A value picked by dragging.                                                                    |
| `spinner`: `Spinner`                                                                                                                                                                                                                                                                                     | A loading spinner.                                                                             |
| `switch`: `Switch`                                                                                                                                                                                                                                                                                       | An on/off switch.                                                                              |
| `table`: `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableHead`, `TableRow`, `TableCell`, `TableCaption`                                                                                                                                                                                        | A data table.                                                                                  |
| `tabs`: `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`, `tabsListVariants`                                                                                                                                                                                                                             | Tabbed panels.                                                                                 |
| `textarea`: `Textarea`                                                                                                                                                                                                                                                                                   | A multi-line text input.                                                                       |
| `toast`: `Toaster`, `Toast`, `ToastProvider`, `ToastViewport`, `ToastPortal`, `ToastContent`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`, `toast`, `createToastManager`, `useToastManager`                                                                                            | Toasts, with a manager to show them from anywhere.                                             |
| `toggle-group`: `ToggleGroup`, `ToggleGroupItem`                                                                                                                                                                                                                                                         | Toggle buttons where one or several are on.                                                    |
| `toggle`: `Toggle`, `toggleVariants`                                                                                                                                                                                                                                                                     | A button that stays pressed.                                                                   |
| `tooltip`: `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipProvider`                                                                                                                                                                                                                              | A short hint shown on hover or focus.                                                          |

### `@kestack/web-platform/ui-deprecated/viewers/diff-viewer`

| Export               | What it does                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `DiffViewer`         | Shows one file's diff, side by side or unified; its options can be held by the caller to keep. |
| `defaultDiffOptions` | The options a diff opens with: split, unwrapped, both sides, folded.                           |

### `@kestack/web-platform/ui-deprecated/viewers/file-tree`

| Export          | What it does                                                    |
| --------------- | --------------------------------------------------------------- |
| `FileTree`      | Shows a list of file paths as a tree of folders.                |
| `expandAll`     | Every folder path in a list of files, to open the whole tree.   |
| `expandToDepth` | The folder paths no deeper than a given depth.                  |
| `expandTo`      | The folder paths that lead to one file, to reveal it.           |
| `toggleSubtree` | Opens or closes one folder together with every folder under it. |

### `@kestack/web-platform/ui-deprecated/viewers/git-changes`

| Export               | What it does                                                                         |
| -------------------- | ------------------------------------------------------------------------------------ |
| `ChangeBadge`        | The `new` or `mod` mark for an added or modified item.                               |
| `ChangesMenu`        | The menu that shows or hides changes and picks the branch they are measured against. |
| `changeSurfaceClass` | Border classes that mark an added or modified surface.                               |
| `defaultGitOptions`  | Changes shown, unchanged items kept.                                                 |
| `uncommittedBaseRef` | The base ref, `HEAD`, that means the working tree's uncommitted changes.             |
| `rollUpChanges`      | Each owner's change status from the files it owns.                                   |
| `changedPathsUnder`  | The changed files under one or more path prefixes.                                   |

### `@kestack/web-platform/ui-deprecated/viewers/json`

| Export       | What it does                              |
| ------------ | ----------------------------------------- |
| `JsonViewer` | Shows a JSON value as a collapsible view. |
| `JsonTree`   | Shows a JSON value as an expandable tree. |
| `JsonEditor` | Edits JSON text in CodeMirror.            |

### `@kestack/web-platform/ui-deprecated/viewers/source-explorer`

| Export           | What it does                                                               |
| ---------------- | -------------------------------------------------------------------------- |
| `SourceExplorer` | A dialog that opens one scope's documentation and files, with their diffs. |

### `@kestack/web-platform/ui-deprecated/viewers/source-viewer`

| Export         | What it does                                                       |
| -------------- | ------------------------------------------------------------------ |
| `SourceViewer` | Shows highlighted source with line numbers, ranges and diff lines. |

### `@kestack/web-platform/ui-deprecated/components/hooks/use-element-width`

| Export            | What it does                           |
| ----------------- | -------------------------------------- |
| `useElementWidth` | An element's content width, kept live. |

### `@kestack/web-platform/ui-deprecated/components/hooks/use-mobile`

| Export         | What it does                                                                |
| -------------- | --------------------------------------------------------------------------- |
| `useIsMobile`  | Whether the screen is phone-sized; wide on the server and during hydration. |
| `MOBILE_QUERY` | The media query `useIsMobile` reads.                                        |

### `@kestack/web-platform/ui-deprecated/components/hooks/use-scroll`

| Export      | What it does                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| `useScroll` | Keeps a scroller pinned to its bottom as content grows, until the user scrolls up; scrolls back on request. |

### `@kestack/web-platform/ui-deprecated/components/utils`

| Export | What it does                                               |
| ------ | ---------------------------------------------------------- |
| `cn`   | Joins class names and merges conflicting Tailwind classes. |

### `@kestack/web-platform/ui-deprecated/components/scroll-styles`

| Export            | What it does                                                                        |
| ----------------- | ----------------------------------------------------------------------------------- |
| `scrollbarStyles` | Classes for thin scrollbars on devices with a fine pointer.                         |
| `scrollBar`       | The same classes for a `default`, `small` or hidden scrollbar, in one or both axes. |

### `@kestack/web-platform/ui-deprecated/components/shadow-dom`

| Export           | What it does                                                                     |
| ---------------- | -------------------------------------------------------------------------------- |
| `ShadowScope`    | Renders its children in a shadow root with the given CSS and a portal container. |
| `useShadowScope` | The shadow root, portal container and Theme of the nearest `ShadowScope`.        |

### `@kestack/web-platform/ui-deprecated/input`

How a person drives the app: the device, touch gestures, keys and sounds. The gestures are [@kestack/use-gesture](../../packages/use-gesture)'s, passed through so imports from here keep working; new code imports them from there.

| Export             | What it does                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `play`             | Plays one short sound made by the browser, such as `tick`, `arm`, `confirm` or `wrong`; the web's twin of haptics.                           |
| `DEVICE_SCRIPT`    | Inline script that marks `<html>` with `data-keyboard` and `data-touch` before the first paint; `./app/document`'s Document already adds it. |
| `useDevice`        | Whether this device has a keyboard, a touch screen or both, live; a key pressed outside a text field turns keyboard on.                      |
| `GestureProvider`  | Follows every touch and pen finger in the Gesture Zones inside it; put one at the app's root.                                                |
| `GestureZone`      | An area where the app may own touch; zones nest, and the browser scrolls when no listener takes the touch.                                   |
| `useGesture`       | Every finger its nearest Gesture Zone hears, with motion values that follow it; never says what the Gesture means.                           |
| `useSwipe`         | The Swipe Recognizer: fingers moving one way, Tracking with motion values, then a Commit or a Cancel.                                        |
| `useSidebar`       | A sidebar that follows a Swipe open from anywhere or an edge, and back, then settles open or closed.                                         |
| `usePullToRefresh` | Pull to refresh: a Swipe down at a list's top, followed with resistance, refreshing past a distance.                                         |

### `@kestack/web-platform/theme`

The theme a React app shows. Its head `Script` carries the runtime from `theme/script`; `useTheme` reads what the runtime put on `<html>` and asks it to switch.

| Export        | What it does                                                                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `createTheme` | Makes the app's theme from its `defaultTheme`: the `Script` for the Document's head, and `useTheme` for its `theme`, `scheme` and `setTheme`. |

### `@kestack/web-platform/theme/script`

The theme for any page, with no React, such as an HTML page a Worker writes.

| Export        | What it does                                                                                                                                                                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `themeScript` | The script for a `<script>` in the head: it puts the kept theme on `<html>` before the body paints, then follows every pick made on the site and, in a frame, the theme its parent shows, and passes each change on to the page's own frames. |

### `@kestack/web-platform/ui/foundations`

The new UI, which replaces `ui-deprecated`; its guide is [src/ui/README.md](./src/ui/README.md) and every decision behind it is in [src/ui/foundations/decisions.md](./src/ui/foundations/decisions.md). This TypeScript is the source of the foundations' CSS, which `pnpm generate` writes and `pnpm build` regenerates.

| Export              | What it does                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `TOKEN_GROUPS`      | Every color and the corner size under shadcn's names, grouped, each with its name, what it is and where it is used.            |
| `TOKENS`            | Every token's name in one list, fills and the text on them, in the order the groups give them.                                 |
| `THEME_DEFINITIONS` | Every theme: its name, light or dark, what it looks like, and a value for every token.                                         |
| `THEMES`            | Every theme's name: `light`, `dark`, `paper`, `midnight` and `forest`.                                                         |
| `THEME_ATTRIBUTE`   | `data-ui-theme`, which applies a theme to an element and everything inside it.                                                 |
| `schemeOf`          | Whether a theme is light or dark.                                                                                              |
| `cn`                | Joins class names, the later winning where two set the same thing; it knows the text roles are sizes.                          |
| `TEXT_ROLES`        | Every text role, such as `body` or `title`: its size, line height, weight, letter spacing, and where it is used.               |
| `FONT_FAMILIES`     | The two families, Inter and JetBrains Mono: the stack that names each, and where each is used.                                 |
| `INTER_FALLBACK`    | The local Arial sized to Inter's metrics, so text set before Inter arrives moves nothing when it does.                         |
| `SIZES`             | The sizes that follow the pointer, `control` to `row-2`: each one's touch and mouse height, for `h-*`, `size-*` and `min-h-*`. |
| `CONTROL_TEXT`      | `text-control`: 16px on touch, so iOS doesn't zoom into a field, and 14px under a mouse.                                       |
| `EASINGS`           | The three curves, `out`, `in-out` and `in`, for Tailwind's `ease-*` classes: each curve, and where it is used.                 |
| `DURATIONS`         | The four durations, 150, 200, 250 and 350ms, each with what it is for and where it is used.                                    |
| `SPRING`            | The one spring, for Motion, for anything that follows a finger.                                                                |
| `exitOf`            | How long an exit takes after a given entrance: the step below it.                                                              |
| `LAYERS`            | The four depths, `page`, `sticky`, `overlay` and `lifted`: each one's z-index, its `z-*` class, and what goes there.           |
| `STACK`             | The one order inside a component, `z-stack`: a pile whose front is on top, each part placed by its `--stack-index`.            |
| `renderTokensCss`   | The whole of `tokens.css`, rendered from the token list and the themes.                                                        |
| `renderTypeCss`     | The whole of `type.css`, rendered from the text roles and the families.                                                        |
| `renderDensityCss`  | The whole of `density.css`, rendered from the sizes and the control text: touch values, then mouse values.                     |
| `renderMotionCss`   | The whole of `motion.css`, rendered from the curves.                                                                           |
| `renderLayersCss`   | The whole of `layers.css`, rendered from the layers: one `z-*` utility each.                                                   |

### `@kestack/web-platform/ui/foundations.css`

| Export            | What it does                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `foundations.css` | Every foundation's generated CSS: colors and themes, type, then motion; imported alone by a page that already has Tailwind through the deprecated UI. |

### `@kestack/web-platform/ui/fonts.css`

| Export      | What it does                                                                                        |
| ----------- | --------------------------------------------------------------------------------------------------- |
| `fonts.css` | The two families, Inter and JetBrains Mono, for a page whose Tailwind comes from the deprecated UI. |

### `@kestack/web-platform/ui/styles.css`

| Export       | What it does                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `styles.css` | The one stylesheet an app on the new UI imports: the fonts, Tailwind and its typography plugin, then the foundations. |

### `@kestack/web-platform/ui/composition.md`

| Export           | What it does                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `composition.md` | How the new UI's components combine into a screen; the docs site shows it as its Composition page. |

### `@kestack/web-platform/ui/components/*`

One path per component of the new UI, each built on UI SDK and documented on the docs site; the guide is [src/ui/README.md](./src/ui/README.md). Each row is one path, `ui/components/<name>`; every part takes `className`, added last.

| Export                                                                                                                                                                                                                                                          | What it does                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `button`: `Button`, `ButtonTitle`, `BUTTON_VARIANTS`, `BUTTON_SIZES`, `BUTTON_FLUSH`                                                                                                                                                                            | Runs an action, and shows a spinner while its click's Promise runs.                                                                               |
| `menu`: `Menu`, `MenuTrigger`, `MenuContent`, `MenuItem`, `MenuCheckboxItem`, `MenuRadioGroup`, `MenuRadioItem`, `MenuGroup`, `MenuGroupLabel`, `MenuSeparator`, `MenuSub`, `MenuSubTrigger`, `MenuSubContent`                                                  | A list of actions behind a button, opening beside it.                                                                                             |
| `context-menu`: `ContextMenu`                                                                                                                                                                                                                                   | Wraps one thing and opens its actions on a right-click or a long press, which it shows as it is held; a `MenuTrigger` inside opens the same menu. |
| `command`: `Command`, `CommandDialog`, `CommandInput`, `CommandEmpty`, `CommandList`, `CommandGroup`, `CommandGroupLabel`, `CommandItem`, `CommandItemIcon`, `CommandItemText`, `CommandShortcut`, `CommandSeparator`, `CommandPage`, `createCommandController` | A search over a list of commands; in a `CommandDialog`, a command palette.                                                                        |
| `tabs`: `Tabs`, `TabsList`, `TabsTab`, `TabsPanels`, `TabsPanel`, `createTabsController`                                                                                                                                                                        | Sections of one place; on a phone, the panels swipe. `fill` keeps the tabs in place, each panel scrolling on its own.                             |
| `field`: `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldSet`, `FieldLegend`, `FieldGroup`, `Label`                                                                                                                                              | A control's label, hint and error, wired to it.                                                                                                   |
| `input`: `Input`, `InputGroup`, `InputClear`, `Textarea`, `createInputController`                                                                                                                                                                               | Text typed in one line or several.                                                                                                                |
| `select`: `Select`, `SelectLabel`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectGroupLabel`, `SelectSeparator`                                                                                                          | One value picked from a list that opens beside the box.                                                                                           |
| `checkbox`: `Checkbox`, `CheckboxGroup`, `createCheckboxController`, `createCheckboxGroupController`                                                                                                                                                            | Chosen or not, saved with a form; a group can have a "select all".                                                                                |
| `radio-group`: `RadioGroup`, `Radio`, `createRadioGroupController`                                                                                                                                                                                              | One of a few options, all in view.                                                                                                                |
| `switch`: `Switch`, `createSwitchController`                                                                                                                                                                                                                    | A setting on or off, applied at once.                                                                                                             |
| `popover`: `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverTitle`, `PopoverDescription`, `PopoverClose`                                                                                                                                                  | A small panel about one control, beside it; dims the page while open.                                                                             |
| `dialog`: `Dialog`, `DialogTrigger`, `DialogContent`, `DialogTitle`, `DialogDescription`, `DialogActions`, `DialogBar`, `DialogClose`                                                                                                                           | A side task over the page; `phone="drawer"` makes it a drawer on a phone, `phone="top"` hangs it from the top, clear of the keyboard.             |
| `drawer`: `Drawer`, `DrawerTrigger`, `DrawerContent`, `DrawerTitle`, `DrawerDescription`, `DrawerActions`, `DrawerClose`                                                                                                                                        | A sheet from the bottom that a swipe down closes.                                                                                                 |
| `toast`: `Toaster`, `toast`, `createToaster`, `ToastRegion`, `Toast`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`                                                                                                                             | Short messages about what just happened; mount one `Toaster`.                                                                                     |
| `spinner`: `Spinner`, `SPINNER_SIZES`                                                                                                                                                                                                                           | Work under way, for an unknown time.                                                                                                              |
| `iframe`: `IFrame`, `KestackLoading`, `FADE_MS`, `FALLBACK_AFTER_MS`, `FALLBACK_LEAST_MS`                                                                                                                                                                       | Another page in a box, shown once it has loaded, with a fallback at its center until then.                                                        |
| `skeleton`: `Skeleton`                                                                                                                                                                                                                                          | The shape of content while it loads.                                                                                                              |
| `empty`: `Empty`, `EmptyIcon`, `EmptyTitle`, `EmptyDescription`, `EmptyActions`                                                                                                                                                                                 | What a place shows when it has nothing yet.                                                                                                       |
| `badge`: `Badge`, `BADGE_VARIANTS`                                                                                                                                                                                                                              | A short label on something, such as "Beta" or "Failed".                                                                                           |
| `kbd`: `Kbd`                                                                                                                                                                                                                                                    | A key or a shortcut as a key cap, written as this platform writes it.                                                                             |
| `scroll-area`: `ScrollArea`, `createScrollAreaController`                                                                                                                                                                                                       | A region that scrolls inside itself, with a thin scrollbar of our own.                                                                            |
| `tooltip`: `Tooltip`, `TooltipTrigger`, `TooltipContent`, `TooltipShortcut`, `createTooltipController`                                                                                                                                                          | A few words that name a control or add a hint, on pointing at it or focus.                                                                        |
| `collapsible`: `Collapsible`, `CollapsibleTrigger`, `CollapsiblePanel`, `createCollapsibleController`                                                                                                                                                           | A quiet line that shows and hides what is under it.                                                                                               |
| `segmented-control`: `SegmentedControl`, `SegmentedControlItem`, `createSegmentedControlController`                                                                                                                                                             | One of a few options in a row, the checked one on a pill that slides to it.                                                                       |
| `copy-button`: `CopyButton`, `TOLD_MS`                                                                                                                                                                                                                          | A Button that copies text, and says for a moment whether it worked.                                                                               |

### `@kestack/web-platform/ui/blocks/*`

One path per block of the new UI: a whole interaction built from its components, documented on the docs site; the guide is [src/ui/README.md](./src/ui/README.md). Each row is one path, `ui/blocks/<name>`.

| Export                                                                                                                                                                                         | What it does                                                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gallery`: `Gallery`, `GalleryItem`                                                                                                                                                            | Anything on the page, opened over it to zoom, pan, turn and swipe through, flying out of its place and back.                                                                                                                          |
| `sidebar`: `Sidebar`, `SidebarTrigger`, `SidebarClose`, `SidebarHeader`, `SidebarPanel`, `SidebarDrawer`, `SidebarContent`, `SidebarSection`, `SidebarGroup`, `SidebarLink`, `useSidebarState` | A column beside the page on a wide screen, and on a phone a drawer a swipe pulls out under the finger, opening one of five ways: over the page, pushing it, or under it as the page slides, shrinks or swings off it.                 |
| `header`: `Header`, `HeaderTitle`, `HeaderActions`                                                                                                                                             | A screen's header: one 52px row of what the app puts in it, a hairline once something scrolls under it.                                                                                                                               |
| `page`: `Page`, `Dock`, `useShortcut`                                                                                                                                                          | One screen: its header, the one element that scrolls, and a dock for its one action, at the foot on a phone and in the header from `md`.                                                                                              |
| `tab-bar`: `TabBar`, `TabBarGroup`, `TabBarItem`                                                                                                                                               | Tabs for a thumb: capsules with a pill under the current tab that a drag carries, and tabs on their own as circles; each a button or a router's link.                                                                                 |
| `list`: `List`, `ListSection`, `ListItem`, `ListDot`, `ListCheck`, `ListText`, `ListTitle`, `ListCaption`, `ListChevron`, `ROW_DATA`, `rowClass`                                               | Rows edge to edge with hairlines inset to the text, sized by the pointer, and keys that run through a screen's sections.                                                                                                              |
| `status-dot`: `StatusDot`                                                                                                                                                                      | A dot for a live state: `ready`, `busy` (breathing), `failed`, or `idle` as a hollow ring; dimmed while `stale`.                                                                                                                      |
| `page-message`: `PageMessage`                                                                                                                                                                  | What a whole page says when it has nothing to show: an icon, a title, a sentence, and one action or progress, each at a fixed place.                                                                                                  |
| `stale-banner`: `StaleBanner`                                                                                                                                                                  | One sentence that what shows is a saved copy, or that a refresh failed, with an optional action.                                                                                                                                      |
| `freshness`: `Freshness`, `freshness`                                                                                                                                                          | How long ago a time was, as a phone says it: `just now`, `4 min ago`, `yesterday`; it keeps itself current.                                                                                                                           |
| `thumb-picker`: `ThumbPicker`                                                                                                                                                                  | Two fingers walk a tree of places: the left thumb held still, another finger swipes; up and down move, right opens, left goes back, lifting goes.                                                                                     |
| `code`: `Code`, `Diff`, `diffLines`, `hunksOf`, `parsePatch`, `countOf`, `languageOf`                                                                                                          | Source highlighted by Lezer once on screen and finished, with a copy button; a change to a file as a diff, from the text before and after or a patch.                                                                                 |
| `markdown`: `Markdown`, `blocksOf`, `listsApart`                                                                                                                                               | Calm prose from Markdown, parsed a block at a time; code through `Code`, pictures in the Gallery, videos in place.                                                                                                                    |
| `chat`: `Transcript`, `Message`, `MessageActions`, `Writing`, `Composer`, `ComposerTextarea`                                                                                                   | A conversation: thousands of messages drawn a few at a time, opening at the end, paging older ones in above and never scrolling by itself; a message’s frame; and the composer with an editor, attachments, chips and Send or Stop.   |
| `prompt-editor`: `PromptEditor`, `PromptAttach`                                                                                                                                                | Where a prompt is written, in the Composer: plain text in CodeMirror, fetched once the page is up; a character such as `/` opens a picker at the caret whose pick goes in as a chip; files pasted, dropped or attached are handed on. |

### `@kestack/web-platform/plugins`

What a plugin package builds on; see [docs/plugins.md](../../docs/plugins.md).

| Export                    | What it does                                                                                                                                              |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `platform`                | Where the page runs: `{ shell, os }`, such as `{ shell: 'desktop', os: 'linux' }`, read before any script.                                                |
| `Platform`, `Shell`, `Os` | Schemas of that answer and its parts: shells `web`, `ios`, `android`, `desktop`; OSes `macos`, `windows`, `linux`, `ios`, `android`, `chromeos`, `other`. |
| `Unavailable`             | The variant of a plugin's support union where it cannot work: `{ _tag: 'Unavailable', reason, platform }`.                                                |
| `unavailable`             | Makes an `Unavailable` for a reason, on the platform the page runs on unless given one.                                                                   |
| `plugin`                  | A plugin's plugin for there: Capacitor's native one, the desktop shell's, or the web one, made once.                                                      |
| `desktopBridge`           | The desktop shell's `kestackShell` bridge, when the page runs inside it.                                                                                  |
| `DesktopPluginError`      | The Error a desktop plugin's refusal becomes, keeping its `code`.                                                                                         |

### `@kestack/web-platform/plugins/node`

| Export         | What it does                                                                            |
| -------------- | --------------------------------------------------------------------------------------- |
| `pluginHalves` | The `worker` or `desktop` half of every plugin an app depends on, as module specifiers. |

### `@kestack/web-platform/shell`

| Export           | What it does                                                                  |
| ---------------- | ----------------------------------------------------------------------------- |
| `ShellUpdate`    | A line asking to update the app, shown only in a shell older than `minBuild`. |
| `installedBuild` | The installed shell's build, or none in a browser.                            |
| `shellBehind`    | Whether the shell around the page is older than a given build.                |

### `@kestack/web-platform/shell/config`

| Export        | What it does                                                                       |
| ------------- | ---------------------------------------------------------------------------------- |
| `defineShell` | Checks and hands back an app's shells: id, name, live URL, `build` and `minBuild`. |

### `@kestack/web-platform/pwa`

The PWA on the page.

| Export                  | What it does                                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `PwaHead`               | The PWA's head tags for a Kabuki Start Document's `head`: the manifest link, the Apple icon and title, the Splash and the Build ID. |
| `Pwa`                   | Around the app in the Document: registers the worker, shows the Update Prompt while a new version waits, and offers install once.   |
| `PwaProvider`           | Registers the worker after mount and gives `usePwa` its Status; `Pwa` renders it.                                                   |
| `pwaHead`               | Head tags: manifest link, Apple icon, and meta tags for the Build ID, build time and commit.                                        |
| `pwaName`               | The app's name, as `pwa({ name })` gave it to the manifest.                                                                         |
| `pwaIncluded`           | Whether this build is a PWA: `false` when it was built with `noPwa()`.                                                              |
| `usePwa`                | The Status with `checkForUpdate` and `applyUpdate` (`Unsupported` before mount), and the page's `version`.                          |
| `updateToNewest`        | Once per page load, from anywhere: checks for a newer build and applies it once downloaded, so every page reloads into it.          |
| `clearRuntimeCache`     | Deletes every Runtime Cache; works outside `PwaProvider`, for example in sign-out.                                                  |
| `UpdatePrompt`          | Persistent toast while an update is ready; accepting it reloads every page into it.                                                 |
| `splashHead`            | The iOS startup image tags, one per screen iOS matches.                                                                             |
| `splashScreens`         | Each splash image's size, its `/splash/<w>x<h>.png` path, and the screen it is for, for an app to draw them.                        |
| `useInstall`            | Install state with `prompt` and `dismiss` (remembered 30 days); call it in the root to catch the browser's offer.                   |
| `InstallPrompt`         | A Drawer from the bottom on small screens, a corner card on larger ones, manual steps on iOS Safari.                                |
| `Install`               | The Effect service behind `useInstall`, with its `layer`.                                                                           |
| `InstallState`          | Tagged enum `Unsupported`, `Available`, `ManualIos`, `Installed`, `Dismissed`.                                                      |
| `IosSteps`              | The Share, then Add to Home Screen steps `InstallPrompt` shows on iOS Safari, for an app's own install screen.                      |
| `isIosSafari`           | Whether a `navigator` is Safari on iOS or iPadOS, where install has no API and only those steps work.                               |
| `useOnline`             | Whether the browser is online; `true` before mount.                                                                                 |
| `OfflineIndicator`      | "You're offline" pill in a live region, stacked above sheets.                                                                       |
| `Online`                | The Effect service behind `useOnline`, with its `layer`.                                                                            |
| `useDisplayMode`        | The display mode, such as `browser` or `standalone`; `browser` before mount.                                                        |
| `DisplayMode`           | The Effect service behind `useDisplayMode`, with its `layer`.                                                                       |
| `useStoragePersistence` | Persisted flag with `persist` and `estimate`; `null` while unknown.                                                                 |
| `StoragePersistence`    | The Effect service behind `useStoragePersistence`, with its `layer`.                                                                |

### `@kestack/web-platform/pwa/splash`

`splashHead` and `splashScreens` alone, without the page's React and worker, for a script that draws the Splash images.

### `@kestack/web-platform/pwa/vite`

| Export  | What it does                                                                                                                                                                                          |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pwa`   | Vite plugins that emit the manifest from the app's `name`, pick the Precache, compute the Build ID, build the worker (or the Kill Switch) with its `plugins`, and add `no-cache` rules to `_headers`. |
| `noPwa` | The Vite plugin for an app that is no PWA: `PwaHead` and `Pwa` draw nothing of their own, and there is no worker or manifest.                                                                         |

### `@kestack/web-platform/pwa/worker`

| Export             | What it does                                                                                                                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `runServiceWorker` | Starts the worker, then each of its `plugins` in order; an app's own `src/sw.ts` calls it once, at the top, as the built-in entry does. A plugin that throws while it starts is logged, and the PWA and the other plugins keep working. |

### `@kestack/web-platform/pwa/fake`

The New build fake, for an app's fake mode, where no service worker runs: the builds a deploy puts out, as the page's PWA sees them. It carries `kestack-fake`, so a production build that brings it in fails.

| Export     | What it does                                                                                                                                                                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `newBuild` | The Fake, for `FakeWorld.make` (`@kestack/kabuki/fake`): its state says whether a newer build is out, none at first; its control `PutOutNewerBuild` puts one out. Its Layer gives std-toolkit's `OnOutdated`: asked once per page load, it waits for a newer build, says so on the page, and reloads into it. |

### `@kestack/web-platform/recipes/account-switcher`

The Account Switcher of a Kabuki app: a Child of the root page, its View in the header, its list for a sheet, and `CurrentAccount` for every page.

| Export                | What it does                                                                                                                                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AccountSwitcherLive` | The Child to place on the root page, given `maxAccounts`: follows auth-toolkit's `Accounts`, shows a switch once under way 150 ms and for at least 300 ms, and runs switch, add and sign-out one at a time.             |
| `AccountSwitcherView` | Its slot in the header, always the width of "Sign in": the button signed out, the Account menu signed in, the remembered avatar or nothing while checking.                                                              |
| `AccountSwitcherRail` | At the foot of a rail or sidebar: the Account menu's avatar, its menu opening beside it, or the remembered avatar while checking. Nothing signed out.                                                                   |
| `AccountSwitcherList` | The Account menu as a list for a sheet, such as a Drawer, from the same Instance: the Active Account, the others to switch to, adding one and signing out. Nothing unless signed in.                                    |
| `CurrentAccount`      | The Capability the root page Provides with `CurrentAccount.layer`, naming `CurrentAccount.capabilities` beside it: who is signed in and the switch on screen as a stream, and Requests to sign in, switch and sign out. |

### `@kestack/web-platform/recipes/local-sign-in`

| Export        | What it does                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------- |
| `LocalSignIn` | Asks who to sign in as on the Local Backend, with one-tap presets and an email and name form. |

### `@kestack/web-platform/recipes/devtools`

The Dock devtools sit in beside a page, and the Dialog that opens them over a page the Dock cannot lay out. Kabuki's Inspector is in [`@kestack/devtools-kabuki/app`](../../devtools/devtools-kabuki/README.md).

| Export           | What it does                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DevtoolsDialog` | Opens devtools full screen over a page it never wraps or lays out, drawn beside it, from the Dock's corner button and Ctrl+/ unless `shortcut` is off; Escape closes them, unless something inside took it first. Kept open across reloads; on a phone, nothing with `onPhones` off.                                                                                                                          |
| `DevtoolsDock`   | Wraps a page with devtools opened from a corner button of one fixed size and place, or Ctrl+/ unless `shortcut` is off: full screen, a resizable bar or side panel, or a floating window, kept across reloads; phones get only full screen and the bar, or nothing with `onPhones` off. With `scrolls="window"`, a page that scrolls the window stays in the document's flow, the bar or panel fixed over it. |

### `@kestack/web-platform/recipes/swipe-row`

| Export     | What it does                                                                                                                                                                 |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SwipeRow` | A row one finger swipes aside, left or right, showing what it does behind it; past 40% of its width or on a flick it slides out and closes its gap. A mouse never swipes it. |

### `@kestack/web-platform/recipes/image-viewer`

| Export        | What it does                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ImageViewer` | Shows an image whole over the page, framed on a blurred backdrop, to zoom into: pinch, double tap, the wheel, buttons or `+`, `-`, `0` zoom it, a drag moves it, and a swipe up or down, Escape or a tap on the backdrop close it at once. Given `images` and `onShow`, it says which it shows, "2 of 5", and moves between them by a swipe sideways, its arrows or the arrow keys. Its buttons fade once it is left alone. |
| `ImageButton` | A thumbnail, or anything given, that opens `ImageViewer` on its image when pressed.                                                                                                                                                                                                                                                                                                                                         |

### `@kestack/web-platform/recipes/touch-layers`

| Export               | What it does                                                                                                                                                                                                                                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Drawer`             | A layer rising from the bottom, closed by a swipe down or a tap outside, kept above the on-screen keyboard with its head in sight and its focused field scrolled into view.                                                                                                                                                               |
| `TopDialog`          | A layer under the status bar with a list to search, in what the keyboard leaves seen, never in motion.                                                                                                                                                                                                                                    |
| `LayerHeader`        | The head of a Drawer or Top Dialog: its title, a way back when given one, and in a Top Dialog a way to close it.                                                                                                                                                                                                                          |
| `raiseKeyboard`      | Raises the on-screen keyboard in the tap that opens a layer whose field takes focus once it is drawn.                                                                                                                                                                                                                                     |
| `useVisibleViewport` | The CSS variables a layer fixed to the page sits by: `--visible-top`, `--visible-height`, `--visible-bottom` (what the keyboard hides of the page's foot) and `--visible-safe-bottom`, read on the browser's own viewport and focus events; keeps a focused field in the layer in sight as it takes focus and as the keyboard takes room. |
| `useKeyboardOver`    | What the keyboard hides of a box in the page's flow, how tall a layer at its foot may be, and whether the keyboard is up; keeps a focused field in the layer in sight.                                                                                                                                                                    |
| `visibleOf`          | What can be seen and how much the keyboard hides, from the layout viewport's height and `visualViewport`: the measure `useVisibleViewport` uses.                                                                                                                                                                                          |
| `overBox`            | How much of a box the keyboard hides, and the room above it: the measure `useKeyboardOver` uses.                                                                                                                                                                                                                                          |
| `SWIPE_DISMISS`      | How far, 80px, or how fast, 500px/s, a swipe down closes a Drawer: for a sheet of an app's own to dismiss alike.                                                                                                                                                                                                                          |

### `@kestack/web-platform/app/vite`

| Export | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app`  | Every Vite plugin a kestack app needs: Tailwind, React, Kabuki Start and the PWA (`pwa: false` for none), with the Web Platform bundled for the server. Under `vite dev` it pipes a Kabuki Session's socket at `/__devtools/kabuki/connect` to the DevTools Server (`devtools`, `http://127.0.0.1:14400` by default, `false` for none), nothing else of DevTools, and it fails any build that carries a fake (`kestack-fake`), a lazy chunk too. |

### `@kestack/web-platform/app/document`

| Export     | What it does                                                                                                                                                                                                                                             |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `document` | The Document for `Start.app({ document })`: Start's head and scripts, Inter preloaded, the Theme (the new UI's `createTheme` or the deprecated one) and the device marked before the first paint, the PWA when the build has it, and the app's own head. |

### `@kestack/web-platform/app/alchemy`

| Export              | What it does                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `Site`              | A Kabuki Start app as a Cloudflare Website: on its domain on a deployed Stage, on Portless's port under `alchemy dev`.         |
| `State`             | Where alchemy keeps a Stack's state: Cloudflare's state store for a deployed Stage, `.alchemy/state` on disk for anyone's own. |
| `where`             | Where the Stage being run serves the site and its API Workers, once it is checked it may be run.                               |
| `isDeployedStage`   | Whether a Stage reaches the world: `prod`, `demo` or a pull request's `prN`.                                                   |
| `assertStageIsSafe` | Refuses a deployed Stage unless `ALLOW_DEPLOY=true`.                                                                           |
| `portlessPort`      | The `PORT` `portless run` gives `pnpm dev`; throws when there is none.                                                         |
| `backend`           | A backend Worker's `build`: anywhere but `alchemy dev`, failing if it carries a fake (`kestack-fake`).                         |

## Usage

### A kestack app

An app writes its Vite config, its `src/app.tsx` and its `alchemy.run.ts`; the Web Platform gives the rest, and the app is a PWA. Lifted from `apps/code`.

```tsx
// vite.config.ts
plugins: [app({ name: 'Code', platform: cloudflare(), app: 'src/app' })],

// src/app.tsx
export default Start.app({
  router,
  view: Shell.view,
  document: document({ theme: Theme, head: <link rel="icon" href="/favicon.svg" /> }),
  layer,
});

// alchemy.run.ts
export default Stack('Code', { providers, state: State }, Site({ host: 'code', zone: 'kishore.app' }));
```

- Start builds the client and the Worker; `pwa()` then writes `sw.js`, `manifest.webmanifest` and a `_headers` block with `Cache-Control: no-cache` for both into the client's folder. The worker entry is the app's `src/sw.ts` if it has one, or a built-in one.
- `name` is all the manifest needs: its colors are the default Theme's, and its icons are `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `apple-touch-icon.png` in `public/`; the build warns about any that is missing. `pwa: { manifest }` overrides any field. The Install Prompt is titled with the name, and iOS labels the home-screen icon with `short_name`, else `name`.
- `pwa: { splash: true }` lists the iOS startup images, `/splash/<w>x<h>.png` for each of `splashScreens`, which the app draws into `public/`. It turns on `apple-mobile-web-app-capable`, which iOS shows them only with; the Status Bar Surface keeps the status bar on the Theme.
- The worker saves the build's assets and Kabuki Start's App Shell, and answers every page navigation with the App Shell, without the network ([ADR 0013](../../docs/adr/0013-the-service-worker-answers-every-page-with-the-app-shell.md)). The app starts in it at the page's URL and each page asks the server for its data, so the app always opens, while server data needs a connection. A static page's data is the exception: it is the same for everyone, so the worker keeps each Static Data file of Kabuki Start's once it has been fetched, and the app starts its static places from them, so a static page opens whole, and offline once it has been seen ([ADR 0014](../../docs/adr/0014-the-service-worker-keeps-the-static-data.md)). A Render Mode otherwise only says what answers when no worker does. The App Shell must carry the server build Start's Pages name: a copy an older deploy drew, as iOS Safari can answer even a `reload` fetch with, is asked for once more past every cache, then fails install, as a network or server failure while asking for Start's Pages does, so the browser tries again. An app that says it is not on Start has no App Shell, and every page is the network's.
- `pwa: { plugins: ['@acme/downloads/worker'] }` adds to the worker: the built-in entry imports each specifier's default export, a `WorkerPlugin` with a `name` and a `start(global)` that adds its own listeners, and passes them all to `runServiceWorker({ plugins })` ([ADR 0008](./docs/adr/0008-service-worker-plugins-are-module-specifiers.md)). They resolve from the app's root, as the page reads its packages: from `src` under `vite dev`. An app with its own `src/sw.ts` passes its plugins there, and setting `plugins` beside it fails the build. The worker never answers another origin's requests unless a `strategies` rule names that origin, so a large or ranged download elsewhere goes straight to the network.
- In `vite dev` the worker is off unless `pwa: { dev: true }`. `pwa: { enabled: false }` builds the Kill Switch, and `pwa: false` makes the app no PWA at all. Paths under `neverCache` (default `/api/auth/`), non-GET requests and `navigation.denylist` never reach the caches, and a navigation to a path with a file extension or under `/_kabuki/` goes to the network; an app with other server-only URLs lists them in `navigation.denylist`.
- While an update waits, every page is still this build's App Shell, so all stay on one Build ID until the user accepts.
- `Site` takes what the app adds, such as `env`, from a function given where the Stage serves; app-specific Workers stay in the app.

### What the Document puts before the first paint

`document({ theme })` draws Start's head and scripts with the Web Platform's look, and `around` wraps every page, as `apps/kabuki-start` wraps it in Kabuki's devtools. `prompts: { update: 'reload', install: 'off' }` reloads into a new version as soon as it is ready and never offers install, as `apps/docs` does. It takes an update once per build in a tab: a page that comes back still on the build it updated from, because the new worker never took over, keeps running instead of reloading again, and says so in the console.

```css
/* src/styles.css */
@import '@kestack/web-platform/ui-deprecated/theme/global.css';
@import '@kestack/web-platform/ui-deprecated/theme/font-inter.css';
```

- Text never moves when Inter arrives. `FontPreload` asks for Inter's Latin
  file before the first paint, and it is the very file `font-inter.css`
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
