import { isBrowser } from './dom-events.js';

export type DisplayModeValue =
  | 'browser'
  | 'standalone'
  | 'minimal-ui'
  | 'fullscreen'
  | 'window-controls-overlay';

export const INSTALLED_MODES = [
  'fullscreen',
  'window-controls-overlay',
  'standalone',
  'minimal-ui',
] as const;

export const displayModeQuery = (mode: DisplayModeValue) =>
  window.matchMedia(`(display-mode: ${mode})`);

export const readDisplayMode = (): DisplayModeValue => {
  if (!isBrowser()) return 'browser';
  if (typeof window.matchMedia === 'function') {
    const match = INSTALLED_MODES.find(
      (mode) => displayModeQuery(mode).matches,
    );
    if (match !== undefined) return match;
  }
  return (navigator as { readonly standalone?: boolean }).standalone === true
    ? 'standalone'
    : 'browser';
};
