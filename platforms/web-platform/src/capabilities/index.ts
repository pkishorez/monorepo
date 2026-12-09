// What a capability package builds on: where the page runs, and the
// version of a plugin for there. See docs/capabilities.md at the root.
export { Os, Platform, Shell, platform } from './platform.ts';
export { unavailable } from './unavailable.ts';
export { hasNativeVersion, plugin } from './plugin.ts';
export { desktopBridge, DesktopPluginError } from './desktop.ts';

export type { Unavailable } from './unavailable.ts';
export type { PluginVersions } from './plugin.ts';
export type { DesktopAnswer, DesktopBridge } from './desktop.ts';
