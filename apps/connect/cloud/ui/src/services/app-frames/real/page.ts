import { HANDSHAKE } from '@kestack/connect-contracts/cloud-ui/for-app-ui';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';

const START = `
const start = async ({ data, ports }) => {
  if (data?._tag !== '${HANDSHAKE}' || !(data.code instanceof Blob)) return;
  removeEventListener('message', start);
  const url = URL.createObjectURL(data.code.slice(0, data.code.size, 'text/javascript'));
  await import(url);
  URL.revokeObjectURL(url);
  postMessage({ _tag: data._tag }, '*', [ports[0]]);
};
addEventListener('message', start);
`;

export const pageLike = (own: HTMLElement) =>
  `<!doctype html><html ${THEME_ATTRIBUTE}="${own.getAttribute(THEME_ATTRIBUTE) ?? 'dark'}" style="height:100%;color-scheme:${own.style.colorScheme};background-color:${own.style.backgroundColor}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body style="margin:0;height:100%"><script>${START}</script></body></html>`;
