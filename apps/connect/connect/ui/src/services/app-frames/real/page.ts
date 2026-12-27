import { HANDSHAKE } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type { SafeArea } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { themeScript } from '@kestack/web-platform/theme/script';
import { THEME_ATTRIBUTE, THEMES } from '@kestack/web-platform/ui/foundations';

const SEE_THROUGH = 'see-through';

export const DRAWN = 'connect/app-drawn';

const START = `
new MutationObserver((_, watching) => {
  if (document.querySelector('body > div > *') === null) return;
  watching.disconnect();
  document.getElementById('${SEE_THROUGH}').remove();
  parent.postMessage({ _tag: '${DRAWN}' }, '*');
}).observe(document.body, { childList: true, subtree: true });
const start = async ({ data, ports, source }) => {
  if (source !== parent) return;
  if (data?._tag !== '${HANDSHAKE}' || !(data.code instanceof Blob)) return;
  removeEventListener('message', start);
  const url = URL.createObjectURL(data.code.slice(0, data.code.size, 'text/javascript'));
  await import(url);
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

export const pageLike = (own: HTMLElement, safeArea: SafeArea) =>
  `<!doctype html><html style="height:100%${insets(safeArea)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style id="${SEE_THROUGH}">html,body{background:none!important}</style><script>${themeScript({ defaultTheme: themeShown(own) })}</script></head><body style="margin:0;height:100%"><script>${START}</script></body></html>`;
