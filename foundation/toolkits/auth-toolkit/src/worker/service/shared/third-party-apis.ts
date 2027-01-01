import type { OAuthResourceInput } from '@better-auth/oauth-provider';
import {
  isWords,
  LONGEST_PERMISSION,
  MOST_PERMISSIONS,
  resourcePageUrl,
  SHARED_PERMISSIONS,
} from '../../../shared/index.js';
import { OPENID_SCOPES } from './config.js';

export interface ThirdPartyApi {
  readonly address: string;
  readonly name: string;
  readonly permissions: Readonly<Record<string, string>>;
}

export interface ThirdPartyApis {
  readonly scopes: ReadonlyArray<string>;
  readonly outdated: OAuthResourceInput[];
}

export const NO_THIRD_PARTY_APIS: ThirdPartyApis = { scopes: [], outdated: [] };

interface Row {
  readonly identifier: string;
  readonly name: string;
  readonly allowedScopes?: string[] | null;
  readonly disabled?: boolean | null;
  readonly metadata?: {
    readonly permissions?: Readonly<Record<string, string>>;
    readonly retired?: ReadonlyArray<string>;
  } | null;
}

interface Rows {
  readonly findMany: <T>(input: { model: string }) => Promise<T[]>;
}

type Read =
  | { readonly _tag: 'Shared'; readonly api: ThirdPartyApi }
  | { readonly _tag: 'NotShared' }
  | { readonly _tag: 'Unanswered' };

const TIMEOUT_MS = 3000;
const KEPT_MS = 5 * 60_000;
const RETRY_MS = { deployed: 30_000, local: 1000 };
const LONGEST_PAGE = 64 * 1024;
const PERMISSION = /^[\x21\x23-\x5b\x5d-\x7e]+$/;

const describedBy = (
  address: string,
  page: unknown,
): ThirdPartyApi | undefined => {
  if (page === null || typeof page !== 'object') return undefined;
  const {
    resource,
    resource_name: name,
    [SHARED_PERMISSIONS]: listed,
  } = page as Record<string, unknown>;
  if (resource !== address || !isWords(name) || !Array.isArray(listed))
    return undefined;
  if (listed.length === 0 || listed.length > MOST_PERMISSIONS) return undefined;
  const permissions: Record<string, string> = {};
  for (const each of listed as ReadonlyArray<Record<string, unknown> | null>) {
    const permission = each?.name;
    if (
      typeof permission !== 'string' ||
      !PERMISSION.test(permission) ||
      permission.length > LONGEST_PERMISSION ||
      Object.hasOwn(OPENID_SCOPES, permission) ||
      !isWords(each?.words)
    )
      return undefined;
    permissions[permission] = each.words;
  }
  return { address, name, permissions };
};

const ask = async (address: string): Promise<Read> => {
  try {
    const response = await fetch(resourcePageUrl(address), {
      headers: { accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return { _tag: 'NotShared' };
    const text = response.ok ? await response.text() : '';
    const api =
      text.length > 0 && text.length <= LONGEST_PAGE
        ? describedBy(address, JSON.parse(text))
        : undefined;
    return api ? { _tag: 'Shared', api } : { _tag: 'Unanswered' };
  } catch {
    return { _tag: 'Unanswered' };
  }
};

const kept = new Map<string, { readonly read: Read; readonly until: number }>();

const read = async (
  address: string,
  host: keyof typeof RETRY_MS,
): Promise<Read> => {
  const held = kept.get(address);
  if (held && held.until > Date.now()) return held.read;
  const answer = await ask(address);
  if (answer._tag === 'Unanswered')
    console.warn(
      `authWorker: ${resourcePageUrl(address)} did not describe the API. The last copy of it is used, if there is one.`,
    );
  kept.set(address, {
    read: answer,
    until:
      Date.now() + (answer._tag === 'Unanswered' ? RETRY_MS[host] : KEPT_MS),
  });
  return answer;
};

const copyIn = (row: Row | undefined): ThirdPartyApi | undefined =>
  row && !row.disabled && row.metadata?.permissions
    ? {
        address: row.identifier,
        name: row.name,
        permissions: row.metadata.permissions,
      }
    : undefined;

const isSame = (api: ThirdPartyApi, row: Row | undefined) => {
  const copy = copyIn(row);
  return (
    copy !== undefined &&
    JSON.stringify([copy.name, copy.permissions]) ===
      JSON.stringify([api.name, api.permissions])
  );
};

const everShared = (row: Row | undefined) => [
  ...Object.keys(row?.metadata?.permissions ?? {}),
  ...(row?.metadata?.retired ?? []),
];

const MODEL = 'oauthResource';

export const keptThirdPartyApis = async (
  rows: Rows,
): Promise<ReadonlyMap<string, ThirdPartyApi>> =>
  new Map(
    (await rows.findMany<Row>({ model: MODEL })).flatMap((row) => {
      const api = copyIn(row);
      return api ? [[api.address, api] as const] : [];
    }),
  );

export const readThirdPartyApis = async (
  addresses: ReadonlyArray<string>,
  rows: Rows,
  host: keyof typeof RETRY_MS,
): Promise<ThirdPartyApis> => {
  const [reads, found] = await Promise.all([
    Promise.all(addresses.map((address) => read(address, host))),
    rows.findMany<Row>({ model: MODEL }),
  ]);
  const rowOf = new Map(found.map((row) => [row.identifier, row]));
  const apis = addresses.flatMap((address, index) => {
    const answer = reads[index]!;
    if (answer._tag === 'NotShared') return [];
    const api =
      answer._tag === 'Shared' ? answer.api : copyIn(rowOf.get(address));
    return api ? [api] : [];
  });
  const shared = new Set(apis.map(({ address }) => address));
  return {
    scopes: [
      ...new Set([
        ...apis.flatMap(({ permissions }) => Object.keys(permissions)),
        ...found.flatMap(everShared),
      ]),
    ],
    outdated: [
      ...apis
        .filter((api) => !isSame(api, rowOf.get(api.address)))
        .map(({ address, name, permissions }) => ({
          identifier: address,
          name,
          allowedScopes: [
            ...Object.keys(OPENID_SCOPES),
            ...Object.keys(permissions),
          ],
          metadata: {
            permissions,
            retired: everShared(rowOf.get(address)).filter(
              (each) => !Object.hasOwn(permissions, each),
            ),
          },
        })),
      ...found
        .filter(
          ({ identifier, disabled }) => !shared.has(identifier) && !disabled,
        )
        .map(({ identifier, name, metadata }) => ({
          identifier,
          name,
          disabled: true,
          metadata: { ...metadata },
        })),
    ],
  };
};
