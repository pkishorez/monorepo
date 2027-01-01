import themePicker, {
  headings as themePickerHeadings,
} from './blocks/theme-picker/theme-picker.mdx';
import immersiveView, {
  headings as immersiveViewHeadings,
} from './blocks/immersive-view/immersive-view.mdx';
import examples, { headings as exampleHeadings } from './examples/examples.mdx';
import type { WebPlatformSlug as Slug } from '../../../../content/index.ts';
import { page } from '../../shared/index.ts';
import type { Page } from '../../shared/index.ts';
import tokens, {
  headings as tokensHeadings,
} from './foundations/tokens/tokens.mdx';
import motion, {
  headings as motionHeadings,
} from './foundations/motion/motion.mdx';
import type_, { headings as typeHeadings } from './foundations/type/type.mdx';
import layers, {
  headings as layersHeadings,
} from './foundations/layers/layers.mdx';
import density, {
  headings as densityHeadings,
} from './foundations/density/density.mdx';
import theme, {
  headings as themeHeadings,
} from './foundations/theme/theme.mdx';
import button, {
  headings as buttonHeadings,
} from './components/button/button.mdx';
import menu, { headings as menuHeadings } from './components/menu/menu.mdx';
import contextMenu, {
  headings as contextMenuHeadings,
} from './components/context-menu/context-menu.mdx';
import command, {
  headings as commandHeadings,
} from './components/command/command.mdx';
import field, { headings as fieldHeadings } from './components/field/field.mdx';
import input, { headings as inputHeadings } from './components/input/input.mdx';
import select, {
  headings as selectHeadings,
} from './components/select/select.mdx';
import checkbox, {
  headings as checkboxHeadings,
} from './components/checkbox/checkbox.mdx';
import radioGroup, {
  headings as radioGroupHeadings,
} from './components/radio-group/radio-group.mdx';
import switch_, {
  headings as switchHeadings,
} from './components/switch/switch.mdx';
import slider, {
  headings as sliderHeadings,
} from './components/slider/slider.mdx';
import popover, {
  headings as popoverHeadings,
} from './components/popover/popover.mdx';
import dialog, {
  headings as dialogHeadings,
} from './components/dialog/dialog.mdx';
import drawer, {
  headings as drawerHeadings,
} from './components/drawer/drawer.mdx';
import tabs, { headings as tabsHeadings } from './components/tabs/tabs.mdx';
import scrollArea, {
  headings as scrollAreaHeadings,
} from './components/scroll-area/scroll-area.mdx';
import badge, { headings as badgeHeadings } from './components/badge/badge.mdx';
import brandIcons, {
  headings as brandIconsHeadings,
} from './components/brand-icons/brand-icons.mdx';
import kbd, { headings as kbdHeadings } from './components/kbd/kbd.mdx';
import avatar, {
  headings as avatarHeadings,
} from './components/avatar/avatar.mdx';
import resizable, {
  headings as resizableHeadings,
} from './components/resizable/resizable.mdx';
import accountSwitcher, {
  headings as accountSwitcherHeadings,
} from './blocks/account-switcher/account-switcher.mdx';
import stack, { headings as stackHeadings } from './blocks/stack/stack.mdx';
import swipeRow, {
  headings as swipeRowHeadings,
} from './blocks/swipe-row/swipe-row.mdx';
import trail, { headings as trailHeadings } from './blocks/trail/trail.mdx';
import voiceField, {
  headings as voiceFieldHeadings,
} from './blocks/voice-field/voice-field.mdx';
import watch, { headings as watchHeadings } from './blocks/watch/watch.mdx';
import toast, { headings as toastHeadings } from './components/toast/toast.mdx';
import spinner, {
  headings as spinnerHeadings,
} from './components/spinner/spinner.mdx';
import roll, { headings as rollHeadings } from './components/roll/roll.mdx';
import loader, {
  headings as loaderHeadings,
} from './components/loader/loader.mdx';
import iframe, {
  headings as iframeHeadings,
} from './components/iframe/iframe.mdx';
import progress, {
  headings as progressHeadings,
} from './components/progress/progress.mdx';
import skeleton, {
  headings as skeletonHeadings,
} from './components/skeleton/skeleton.mdx';
import empty, { headings as emptyHeadings } from './components/empty/empty.mdx';
import gallery, {
  headings as galleryHeadings,
} from './blocks/gallery/gallery.mdx';
import sidebar, {
  headings as sidebarHeadings,
} from './blocks/sidebar/sidebar.mdx';
import appShell, {
  headings as appShellHeadings,
} from './blocks/app-shell/app-shell.mdx';
import list, { headings as listHeadings } from './blocks/list/list.mdx';
import thumbPicker, {
  headings as thumbPickerHeadings,
} from './blocks/thumb-picker/thumb-picker.mdx';
import statusDot, {
  headings as statusDotHeadings,
} from './blocks/status-dot/status-dot.mdx';
import freshness, {
  headings as freshnessHeadings,
} from './blocks/freshness/freshness.mdx';
import pageMessage, {
  headings as pageMessageHeadings,
} from './blocks/page-message/page-message.mdx';
import staleBanner, {
  headings as staleBannerHeadings,
} from './blocks/stale-banner/stale-banner.mdx';
import copyButton, {
  headings as copyButtonHeadings,
} from './components/copy-button/copy-button.mdx';
import segmentedControl, {
  headings as segmentedControlHeadings,
} from './components/segmented-control/segmented-control.mdx';
import tooltip, {
  headings as tooltipHeadings,
} from './components/tooltip/tooltip.mdx';
import collapsible, {
  headings as collapsibleHeadings,
} from './components/collapsible/collapsible.mdx';
import markdown, {
  headings as markdownHeadings,
} from './blocks/markdown/markdown.mdx';
import code, { headings as codeHeadings } from './blocks/code/code.mdx';
import chat, { headings as chatHeadings } from './blocks/chat/chat.mdx';
import promptEditor, {
  headings as promptEditorHeadings,
} from './blocks/prompt-editor/prompt-editor.mdx';
import corners, {
  headings as cornersHeadings,
} from './foundations/corners/corners.mdx';
import depth, {
  headings as depthHeadings,
} from './foundations/depth/depth.mdx';
import composition, {
  headings as compositionHeadings,
} from '@kestack/web-platform/ui/composition.md';

export const WEB_PLATFORM: Record<Slug, Page> = {
  examples: page(examples, exampleHeadings),
  tokens: page(tokens, tokensHeadings),
  type: page(type_, typeHeadings),
  density: page(density, densityHeadings),
  motion: page(motion, motionHeadings),
  layers: page(layers, layersHeadings),
  depth: page(depth, depthHeadings),
  corners: page(corners, cornersHeadings),
  theme: page(theme, themeHeadings),
  button: page(button, buttonHeadings),
  menu: page(menu, menuHeadings),
  'context-menu': page(contextMenu, contextMenuHeadings),
  command: page(command, commandHeadings),
  'copy-button': page(copyButton, copyButtonHeadings),
  tabs: page(tabs, tabsHeadings),
  'scroll-area': page(scrollArea, scrollAreaHeadings),
  field: page(field, fieldHeadings),
  input: page(input, inputHeadings),
  select: page(select, selectHeadings),
  checkbox: page(checkbox, checkboxHeadings),
  'radio-group': page(radioGroup, radioGroupHeadings),
  switch: page(switch_, switchHeadings),
  slider: page(slider, sliderHeadings),
  'segmented-control': page(segmentedControl, segmentedControlHeadings),
  popover: page(popover, popoverHeadings),
  dialog: page(dialog, dialogHeadings),
  drawer: page(drawer, drawerHeadings),
  tooltip: page(tooltip, tooltipHeadings),
  collapsible: page(collapsible, collapsibleHeadings),
  toast: page(toast, toastHeadings),
  spinner: page(spinner, spinnerHeadings),
  roll: page(roll, rollHeadings),
  loader: page(loader, loaderHeadings),
  progress: page(progress, progressHeadings),
  iframe: page(iframe, iframeHeadings),
  skeleton: page(skeleton, skeletonHeadings),
  empty: page(empty, emptyHeadings),
  badge: page(badge, badgeHeadings),
  kbd: page(kbd, kbdHeadings),
  'brand-icons': page(brandIcons, brandIconsHeadings),
  avatar: page(avatar, avatarHeadings),
  resizable: page(resizable, resizableHeadings),
  'account-switcher': page(accountSwitcher, accountSwitcherHeadings),
  'immersive-view': page(immersiveView, immersiveViewHeadings),
  'theme-picker': page(themePicker, themePickerHeadings),
  gallery: page(gallery, galleryHeadings),
  list: page(list, listHeadings),
  'app-shell': page(appShell, appShellHeadings),
  sidebar: page(sidebar, sidebarHeadings),
  markdown: page(markdown, markdownHeadings),
  code: page(code, codeHeadings),
  chat: page(chat, chatHeadings),
  'prompt-editor': page(promptEditor, promptEditorHeadings),
  'thumb-picker': page(thumbPicker, thumbPickerHeadings),
  stack: page(stack, stackHeadings),
  'swipe-row': page(swipeRow, swipeRowHeadings),
  trail: page(trail, trailHeadings),
  watch: page(watch, watchHeadings),
  'status-dot': page(statusDot, statusDotHeadings),
  'voice-field': page(voiceField, voiceFieldHeadings),
  freshness: page(freshness, freshnessHeadings),
  'page-message': page(pageMessage, pageMessageHeadings),
  'stale-banner': page(staleBanner, staleBannerHeadings),
  composition: page(composition, compositionHeadings),
};
