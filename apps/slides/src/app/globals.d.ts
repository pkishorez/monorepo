import type { SlidesBridge } from '../../desktop/bridge.ts';

declare global {
  const __DECK_ORIGIN__: string;
  const __DECKS_DIR__: string;
  interface Window {
    readonly slides?: SlidesBridge;
  }
}
