import { isPluginName } from '@kestack/connect-plugin-contract/shared';
import { BUNDLE_FILES } from './bundle.js';

export const PLUGIN_PREFIX = '/p/';

export const BUNDLE_FILE = 'bundle.json';

const COMPUTER = /^[A-Za-z0-9_-]{1,128}$/;

export const isComputerId = (id: string) => COMPUTER.test(id);

const restOf = (rest: string) => (rest.startsWith('/') ? rest : `/${rest}`);

export const pluginComputerPath = (
  plugin: string,
  computer: string,
  rest: string,
) => `${PLUGIN_PREFIX}${plugin}/c/${computer}${restOf(rest)}`;

export const pluginBundlePath = (plugin: string) =>
  `${PLUGIN_PREFIX}${plugin}/${BUNDLE_FILE}`;

export const pluginBundleFilePath = (plugin: string, name: string) =>
  `${PLUGIN_PREFIX}${plugin}/${name}`;

export const pluginLinkPath = (plugin: string) =>
  `${PLUGIN_PREFIX}${plugin}/link`;

export const pluginFilePath = (plugin: string, token: string) =>
  `${PLUGIN_PREFIX}${plugin}/file/${token}`;

export type HubPath =
  | {
      readonly _tag: 'Forward';
      readonly plugin: string;
      readonly computer: string;
      readonly rest: string;
    }
  | { readonly _tag: 'Bundle'; readonly plugin: string }
  | {
      readonly _tag: 'BundleFile';
      readonly plugin: string;
      readonly name: string;
    }
  | { readonly _tag: 'Link'; readonly plugin: string }
  | { readonly _tag: 'File'; readonly plugin: string; readonly token: string };

const FORWARD = /^\/p\/([^/?#]+)\/c\/([^/?#]+)(\/[^?#]*)?(?:[?#].*)?$/;

const BUNDLE = /^\/p\/([^/?#]+)\/bundle\.json$/;

const BUNDLED = /^\/p\/([^/?#]+)\/([^?#]+)$/;

const LINK = /^\/p\/([^/?#]+)\/link$/;

const FILE = /^\/p\/([^/?#]+)\/file\/([A-Za-z0-9_.-]{1,8192})$/;

const isSafe = (rest: string) =>
  !rest.includes('//') &&
  !rest.includes('\\') &&
  !rest
    .split('/')
    .some((part) => part === '.' || part === '..' || /%2e|%2f|%5c/i.test(part));

const named = <A extends { readonly plugin: string }>(path: A) =>
  isPluginName(path.plugin) ? path : null;

export const readHubPath = (path: string): HubPath | null => {
  const bundle = BUNDLE.exec(path);
  if (bundle !== null) return named({ _tag: 'Bundle', plugin: bundle[1]! });
  const bundled = BUNDLED.exec(path);
  if (bundled !== null && BUNDLE_FILES.includes(bundled[2]!))
    return named({
      _tag: 'BundleFile',
      plugin: bundled[1]!,
      name: bundled[2]!,
    });
  const link = LINK.exec(path);
  if (link !== null) return named({ _tag: 'Link', plugin: link[1]! });
  const file = FILE.exec(path);
  if (file !== null)
    return named({ _tag: 'File', plugin: file[1]!, token: file[2]! });
  const forward = FORWARD.exec(path);
  if (forward === null) return null;
  const [, plugin, computer, rest = '/'] = forward;
  return isComputerId(computer!) && isSafe(rest)
    ? named({ _tag: 'Forward', plugin: plugin!, computer: computer!, rest })
    : null;
};
