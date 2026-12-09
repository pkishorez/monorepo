import { Option, Schema } from 'effect';
import { PluginHash } from '../shared/index.js';
import { ESchema } from '@kestack/std-toolkit/eschema';

export const HEALTH = '/health';

export const PROTOCOL = 'ke-connect';

export const KEY_PREFIX = 'key.';

export const KEY_HEADER = 'ke-connect-key';

export const keyProtocols = (key: string): ReadonlyArray<string> => [
  PROTOCOL,
  `${KEY_PREFIX}${key}`,
];

export const COMPUTER_PATH = '/rpc';

export type PluginDoor = 'rpc' | 'mcp';

export interface PluginAt {
  readonly plugin: string;
  readonly instance: string;
  readonly hash: string;
  readonly door: PluginDoor;
}

const NAME = '[a-z0-9][a-z0-9-]{0,62}';

const PATH = new RegExp(
  `^/plugins/(${NAME})/(${NAME})/([a-f0-9]{64})/(rpc|mcp)/?$`,
);

export const pluginPath = (
  plugin: string,
  instance: string,
  hash: string,
  door: PluginDoor = 'rpc',
) => `/plugins/${plugin}/${instance}/${hash}/${door}`;

export const pluginOfPath = (path: string): PluginAt | null => {
  const found = PATH.exec(path);
  return found === null
    ? null
    : {
        plugin: found[1]!,
        instance: found[2]!,
        hash: found[3]!,
        door: found[4] as PluginDoor,
      };
};

export interface PluginHttpAt {
  readonly plugin: string;
  readonly instance: string;
  readonly rest: string;
}

const HTTP_PATH = new RegExp(`^/plugins/(${NAME})/(${NAME})/http(/.*)?$`);

export const pluginHttpPath = (plugin: string, instance: string) =>
  `/plugins/${plugin}/${instance}/http`;

export const pluginHttpOfPath = (path: string): PluginHttpAt | null => {
  const found = HTTP_PATH.exec(path);
  return found === null
    ? null
    : { plugin: found[1]!, instance: found[2]!, rest: found[3] ?? '/' };
};

export const CALLER_HEADER = 'ke-connect-caller';

export const ASSETS_PREFIX = '/plugin-assets';

export const ASSETS_DOOR = '/assets';

export interface AssetsAt {
  readonly computer: string;
  readonly plugin: string;
  readonly instance: string;
  readonly file: string;
}

const COMPUTER_ID = '[A-Za-z0-9_-]{1,128}';

const ASSETS = new RegExp(
  `^${ASSETS_PREFIX}/(${COMPUTER_ID})/(${NAME})/(${NAME})(/.*)$`,
);

export const assetsPath = (
  computer: string,
  plugin: string,
  instance: string,
) => `${ASSETS_PREFIX}/${computer}/${plugin}/${instance}`;

export const assetsOfPath = (path: string): AssetsAt | null => {
  const found = ASSETS.exec(path);
  return found === null || found[4] === '/'
    ? null
    : {
        computer: found[1]!,
        plugin: found[2]!,
        instance: found[3]!,
        file: found[4]!,
      };
};

const REF = new RegExp(`${ASSETS_PREFIX}/(${COMPUTER_ID})/${NAME}/${NAME}/`);

const REFS = new RegExp(`${REF.source}[^\\s"'()<>\\[\\]{}\`]*`, 'g');

export type Origins = Readonly<Record<string, string | null>>;

const withoutSlash = (url: string) => url.replace(/\/+$/, '');

export const resolveAsset = (origins: Origins, ref: string): string | null => {
  const found = ref.startsWith(ASSETS_PREFIX) ? REF.exec(ref) : null;
  if (found === null || found.index !== 0) return null;
  const origin = origins[found[1]!];
  return origin === null || origin === undefined
    ? null
    : `${withoutSlash(origin)}${ref}`;
};

export const resolveAssets = (origins: Origins, text: string): string =>
  text.replace(REFS, (ref) => resolveAsset(origins, ref) ?? ref);

export const KEY_EXPIRED = 4401;

export const PLUGIN_MISMATCH = 4409;

export const PluginMismatch = ESchema.make('PluginMismatch', {
  running: Schema.NullOr(PluginHash),
}).build();
export type PluginMismatch = typeof PluginMismatch.Type;

const MismatchJson = Schema.fromJsonString(PluginMismatch.schema);

export const mismatchReason = (running: string | null): string =>
  Schema.encodeSync(MismatchJson)({ running });

export const mismatchOf = (close: {
  readonly code: number;
  readonly reason: string;
}): PluginMismatch | null =>
  close.code !== PLUGIN_MISMATCH
    ? null
    : Option.getOrElse(
        Schema.decodeUnknownOption(MismatchJson)(close.reason),
        () => ({ running: null }),
      );

export const keyExpired = (close: { readonly code: number }) =>
  close.code === KEY_EXPIRED;
