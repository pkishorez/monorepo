import {
  type Bundle,
  type BundleFile,
  pluginFilePath,
} from '@kestack/connect-cloud-contract/forward';

export const fileLinksOf = (connect: string, plugin: string) =>
  new URL(pluginFilePath(plugin, ''), connect).href;

export const framePolicyOf = (connect: string, plugin: string) => {
  const links = fileLinksOf(connect, plugin);
  return [
    "default-src 'none'",
    "script-src 'unsafe-inline' data:",
    "style-src 'unsafe-inline'",
    `img-src data: blob: ${links}`,
    `media-src data: blob: ${links}`,
    'font-src data:',
    "connect-src 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join('; ');
};

export const INLINED_MAX = 32 * 1024 * 1024;

export const isScript = (path: string) =>
  path.endsWith('.mjs') || path.endsWith('.js');

export const isStyle = (path: string) => path.endsWith('.css');

export interface Read {
  readonly file: BundleFile;
  readonly text: string;
}

export interface Wanted {
  readonly styles: ReadonlyArray<string>;
  readonly scripts: ReadonlyArray<string>;
}

const inBundle = (entry: string, reference: string) => {
  const url = new URL(reference, `https://bundle/${entry}`);
  return url.origin === 'https://bundle'
    ? decodeURIComponent(url.pathname.slice(1))
    : null;
};

const listed = (paths: ReadonlyArray<string | null>) =>
  paths.filter((path): path is string => path !== null);

export const wantedBy = (entry: string, html: string): Wanted => {
  const page = new DOMParser().parseFromString(html, 'text/html');
  return {
    styles: listed(
      Array.from(
        page.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"][href]'),
        (link) => inBundle(entry, link.getAttribute('href')!),
      ),
    ),
    scripts: listed(
      Array.from(
        page.querySelectorAll<HTMLScriptElement>('script[type="module"][src]'),
        (script) => inBundle(entry, script.getAttribute('src')!),
      ),
    ),
  };
};

const attribute = (text: string) =>
  text.replace(/[&"<>]/g, (found) => `&#${found.charCodeAt(0)};`);

const inStyle = (text: string) => text.replace(/<\/style/gi, '<\\/style');

const BASE64_CHUNK = 0x8000;

const base64Of = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let at = 0; at < bytes.length; at += BASE64_CHUNK)
    binary += String.fromCharCode(...bytes.subarray(at, at + BASE64_CHUNK));
  return btoa(binary);
};

const styleOf = ({ file, text }: Read) =>
  `<style data-file="${attribute(file.path)}">${inStyle(text)}</style>`;

const scriptOf = ({ file, text }: Read) =>
  `<script type="module" data-file="${attribute(file.path)}" src="data:text/javascript;base64,${base64Of(text)}"></script>`;

export const documentOf = (
  connect: string,
  bundle: Bundle,
  styles: ReadonlyArray<Read>,
  scripts: ReadonlyArray<Read>,
) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${attribute(framePolicyOf(connect, bundle.name))}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="connect-plugin" content="${attribute(bundle.name)}">
<meta name="connect-version" content="${attribute(bundle.version)}">
<style>html,body,#root{height:100%;margin:0}</style>
${styles.map(styleOf).join('\n')}
</head>
<body>
<div id="root"></div>
${scripts.map(scriptOf).join('\n')}
</body>
</html>
`;

const hex = (digest: ArrayBuffer) =>
  Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

export const isIntact = async (file: BundleFile, bytes: Uint8Array) =>
  bytes.byteLength === file.size &&
  hex(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))) ===
    file.sha256;
