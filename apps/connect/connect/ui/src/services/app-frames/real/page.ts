import { HANDSHAKE } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { themeScript } from '@kestack/web-platform/theme/script';
import { THEME_ATTRIBUTE, THEMES } from '@kestack/web-platform/ui/foundations';

const START = `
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

export const pageLike = (own: HTMLElement) =>
  `<!doctype html><html style="height:100%"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><script>${themeScript({ defaultTheme: themeShown(own) })}</script></head><body style="margin:0;height:100%"><script>${START}</script></body></html>`;
