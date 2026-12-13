import {
  BUNDLE_ENTRY,
  BUNDLE_PATH,
  type BundleFile,
  UI_LOADED_ATTRIBUTE,
} from '@kestack/connect-protocol/forward';
import {
  FRAME_CONNECT,
  FRAME_FAILED,
  HUB_ORIGINS_ON_PHONE,
} from '@kestack/connect-protocol/frame';
import { UI_CSS_FILE, UI_FILE } from '@kestack/connect-protocol/package';
import { themeScript } from '@kestack/web-platform/theme/script';
import { ALONE, ASSETS_PREFIX, THEME_COLOR, titled } from './shell.js';

export const NATIVE_ROOT = BUNDLE_PATH.slice(
  0,
  BUNDLE_PATH.lastIndexOf('/') + 1,
);

export const NATIVE_PAGE = `${NATIVE_ROOT}${BUNDLE_ENTRY}`;

const ASSET_FILES = ['icon.svg'] as const;

export const NATIVE_FILES: ReadonlyArray<{
  readonly path: string;
  readonly from: string;
}> = [
  { path: UI_FILE, from: `/ui/${UI_FILE}` },
  { path: UI_CSS_FILE, from: `/ui/${UI_CSS_FILE}` },
  ...ASSET_FILES.map((name) => ({
    path: `${ASSETS_PREFIX.slice(1)}${name}`,
    from: `${ASSETS_PREFIX}${name}`,
  })),
];

export const servedFrom = (pathname: string): string | null => {
  if (!pathname.startsWith(NATIVE_ROOT)) return null;
  const path = pathname.slice(NATIVE_ROOT.length);
  if (path === UI_FILE || path === UI_CSS_FILE) return `/ui/${path}`;
  const assets = ASSETS_PREFIX.slice(1);
  return path.startsWith(assets) && path.length > assets.length
    ? `/${path}`
    : null;
};

const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

const escaped = (text: string) =>
  text.replace(/[<>&"']/g, (char) => `&#${char.charCodeAt(0)};`);

const MESSAGE_STYLES = `#message{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:24px;text-align:center;background:Canvas;color:CanvasText;font:16px/24px system-ui,sans-serif}#message[hidden],#message [hidden],#message p:empty{display:none}#message h1{margin:0;font-size:17px;font-weight:600}#message p{margin:0;max-width:20rem;opacity:.65}#message button{margin-top:12px;min-height:44px;padding:0 20px;border:0;border-radius:10px;background:CanvasText;color:Canvas;font:500 16px/24px system-ui,sans-serif}`;

const boot = (version: string, script: string) => `${ALONE}
const HUBS = ${json(HUB_ORIGINS_ON_PHONE)};
const VERSION = ${json(version)};
const root = document.getElementById('root');
const message = document.getElementById('message');
message.querySelector('button').addEventListener('click', () => location.reload());
const ancestor = location.ancestorOrigins?.[0] ?? (document.referrer ? new URL(document.referrer).origin : null);
const hub = window.parent !== window && HUBS.includes(ancestor) ? ancestor : null;
document.documentElement.toggleAttribute('data-framed', hub !== null);
document.documentElement.setAttribute('${UI_LOADED_ATTRIBUTE}', VERSION);
const channel = hub === null ? null : new MessageChannel();
if (channel !== null) parent.postMessage({ _tag: '${FRAME_CONNECT}' }, hub, [channel.port2]);
const alone = hub !== null
  ? null
  : aloneOver({
      title: document.title,
      after: (ms, then) => setTimeout(then, ms),
      show: ({ title, text, again }) => {
        message.querySelector('h1').textContent = title;
        message.querySelector('p').textContent = text;
        message.querySelector('button').hidden = !again;
        message.hidden = false;
      },
      hide: () => message.remove(),
    });
try {
  (await import(${json(script)})).default.mount(root, {
    port: channel?.port1,
    onReady: () => alone?.ready(),
  });
} catch (error) {
  const why = String(error?.message ?? error);
  if (hub !== null) parent.postMessage({ _tag: '${FRAME_FAILED}', why }, hub);
  else alone?.failed(why);
}`;

export const nativeHtml = (plugin: string, version: string) => {
  const title = escaped(titled(plugin));
  const query = new URLSearchParams({ 'connect-version': version });
  const script = `./${UI_FILE}?${query}`;
  const style = `./${UI_CSS_FILE}?${query}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="${THEME_COLOR}">
<script>${themeScript({ defaultTheme: 'dark' })}</script>
<title>${title}</title>
<link rel="stylesheet" href="${escaped(style)}">
<link rel="modulepreload" href="${escaped(script)}">
<style>html,body,#root{height:100%;margin:0}html[data-framed]{--safe-top:0px;--safe-right:0px;--safe-bottom:0px;--safe-left:0px}${MESSAGE_STYLES}</style>
<script type="module">${boot(version, script)}</script>
</head>
<body><div id="root"></div><main id="message" role="status" hidden><h1></h1><p></p><button type="button" hidden>Try again</button></main></body>
</html>
`;
};

const hex = (digest: ArrayBuffer) =>
  Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

export const bundleFile = async (
  path: string,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<BundleFile> => ({
  path,
  sha256: hex(await crypto.subtle.digest('SHA-256', bytes)),
  size: bytes.byteLength,
});
