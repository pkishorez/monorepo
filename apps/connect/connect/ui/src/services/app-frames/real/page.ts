import { HANDSHAKE } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type { SafeArea } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { themeScript } from '@kestack/web-platform/theme/script';
import {
  REDUCE_MOTION_ATTRIBUTE,
  THEME_ATTRIBUTE,
  THEMES,
} from '@kestack/web-platform/ui/foundations';

export const DRAWN = 'connect/app-drawn';

export const CRASHED = 'connect/app-crashed';

const START = `
const isBlank = () => document.querySelector('body > div > *') === null;
const crashed = (error) => setTimeout(() => {
  if (isBlank()) parent.postMessage({ _tag: '${CRASHED}', why: String(error) }, '*');
});
addEventListener('error', ({ error }) => {
  if (error != null) crashed(error);
});
new MutationObserver((_, watching) => {
  if (isBlank()) return;
  watching.disconnect();
  parent.postMessage({ _tag: '${DRAWN}' }, '*');
}).observe(document.body, { childList: true, subtree: true });
const start = async ({ data, ports, source }) => {
  if (source !== parent) return;
  if (data?._tag !== '${HANDSHAKE}' || !(data.code instanceof Blob)) return;
  removeEventListener('message', start);
  const url = URL.createObjectURL(data.code.slice(0, data.code.size, 'text/javascript'));
  try {
    await import(url);
  } catch (error) {
    return crashed(error);
  }
  URL.revokeObjectURL(url);
  postMessage({ _tag: data._tag }, '*', [ports[0]]);
};
addEventListener('message', start);
`;

const themeShown = (own: HTMLElement) =>
  THEMES.find((theme) => theme === own.getAttribute(THEME_ATTRIBUTE)) ?? 'dark';

const insets = ({ top, right, bottom, left }: SafeArea) =>
  Object.entries({ top, right, bottom, left })
    .map(([side, covered]) => `;--safe-${side}:${covered}px`)
    .join('');

const reduceMotion = (own: HTMLElement) =>
  own.hasAttribute(REDUCE_MOTION_ATTRIBUTE)
    ? ` ${REDUCE_MOTION_ATTRIBUTE}="${own.getAttribute(REDUCE_MOTION_ATTRIBUTE)}"`
    : '';

export const pageLike = (own: HTMLElement, safeArea: SafeArea) =>
  `<!doctype html><html${reduceMotion(own)} style="height:100%${insets(safeArea)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><script>${themeScript({ defaultTheme: themeShown(own) })}</script></head><body style="margin:0;height:100%"><script>${START}</script></body></html>`;
