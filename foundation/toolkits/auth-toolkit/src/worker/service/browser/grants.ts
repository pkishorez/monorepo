import {
  keptThirdPartyApis,
  notesIn,
  OPENID_SCOPES,
  type ThirdPartyApi,
} from '../shared/index.js';

export interface ScopeView {
  name: string;
  description: string;
}

export interface ClientView {
  id: string;
  name: string;
  icon: string | null;
  uri: string | null;
}

export interface ConnectionView {
  id: string;
  api: string | null;
  scopes: ScopeView[];
  note: string | null;
  allowedAt: string;
}

export interface GrantView {
  id: string;
  client: ClientView;
  scopes: ScopeView[];
  grantedAt: string;
  connections: ConnectionView[];
}

interface ClientRecord {
  readonly clientId: string;
  readonly name?: string | null;
  readonly icon?: string | null;
  readonly uri?: string | null;
}

interface RefreshToken {
  readonly clientId: string;
  readonly authorizationCodeId?: string | null;
  readonly resources?: ReadonlyArray<string> | null;
  readonly scopes: ReadonlyArray<string>;
  readonly createdAt: Date | string;
  readonly expiresAt: Date | string;
  readonly revoked?: Date | string | null;
}

type Where = Array<{
  field: string;
  value: unknown;
  operator?: 'eq' | 'in' | 'gt' | 'contains';
}>;

export interface GrantsTable {
  findOne: <T>(input: { model: string; where: Where }) => Promise<T | null>;
  findMany: <T>(input: {
    model: string;
    where?: Where;
    limit?: number;
    sortBy?: { field: string; direction: 'asc' | 'desc' };
  }) => Promise<T[]>;
  updateMany: (input: {
    model: string;
    where: Where;
    update: Record<string, unknown>;
  }) => Promise<unknown>;
  deleteMany: (input: { model: string; where: Where }) => Promise<unknown>;
}

const REFRESH_TOKEN = 'oauthRefreshToken';

const iso = (value: Date | string | number) => new Date(value).toISOString();

export const describeScopes = (
  names: ReadonlyArray<string>,
  api: ThirdPartyApi | undefined,
): ScopeView[] =>
  names.map((name) => ({
    name,
    description: OPENID_SCOPES[name] ?? api?.permissions[name] ?? name,
  }));

export const readClient = async (
  table: Pick<GrantsTable, 'findOne'>,
  id: string,
): Promise<ClientView> => {
  const record = await table.findOne<ClientRecord>({
    model: 'oauthClient',
    where: [{ field: 'clientId', value: id }],
  });
  return {
    id,
    name: record?.name || id,
    icon: record?.icon ?? null,
    uri: record?.uri ?? null,
  };
};

interface Live extends RefreshToken {
  readonly authorizationCodeId: string;
}

const liveOf = async (
  table: GrantsTable,
  userId: string,
  only: Where = [],
): Promise<Live[]> => {
  const tokens = await table.findMany<RefreshToken>({
    model: REFRESH_TOKEN,
    where: [
      { field: 'userId', value: userId },
      { field: 'revoked', value: null },
      { field: 'expiresAt', value: new Date(), operator: 'gt' },
      ...only,
    ],
  });
  return [
    ...new Map(
      tokens
        .filter((token): token is Live => Boolean(token.authorizationCodeId))
        .map((token) => [token.authorizationCodeId, token]),
    ).values(),
  ];
};

const allowedAtOf = async (table: GrantsTable, live: Live) => {
  const [first = live] = await table.findMany<RefreshToken>({
    model: REFRESH_TOKEN,
    where: [{ field: 'authorizationCodeId', value: live.authorizationCodeId }],
    sortBy: { field: 'createdAt', direction: 'asc' },
    limit: 1,
  });
  return new Date(first.createdAt).getTime();
};

const VERIFICATION = 'verification';

interface PendingCode {
  readonly id: string;
  readonly identifier: string;
  readonly value: string;
}

const isCodeFor = (value: string, userId: string, clientId: string) => {
  try {
    const code = JSON.parse(value);
    return (
      code?.type === 'authorization_code' &&
      code.userId === userId &&
      code.query?.client_id === clientId
    );
  } catch {
    return false;
  }
};

const dropPendingCodes = async (
  table: GrantsTable,
  userId: string,
  clientId: string,
): Promise<string[]> => {
  const codes = (
    await table.findMany<PendingCode>({
      model: VERIFICATION,
      where: [{ field: 'value', value: userId, operator: 'contains' }],
    })
  ).filter(({ value }) => isCodeFor(value, userId, clientId));
  if (codes.length > 0)
    await table.deleteMany({
      model: VERIFICATION,
      where: [
        { field: 'id', value: codes.map(({ id }) => id), operator: 'in' },
      ],
    });
  return codes.map(({ identifier }) => identifier);
};

export const listGrants = async (
  table: GrantsTable,
  notes: ReadonlyMap<string, string>,
  userId: string,
): Promise<GrantView[]> => {
  const connections = (
    await Promise.all(
      (await liveOf(table, userId)).map(async (live) => ({
        id: live.authorizationCodeId,
        live,
        allowedAt: await allowedAtOf(table, live),
      })),
    )
  ).sort((a, b) => b.allowedAt - a.allowedAt);
  if (connections.length === 0) return [];
  const apis = await keptThirdPartyApis(table);
  const clientIds = [...new Set(connections.map(({ live }) => live.clientId))];
  return Promise.all(
    clientIds.map(async (clientId): Promise<GrantView> => {
      const own = connections
        .filter(({ live }) => live.clientId === clientId)
        .map(({ id, live, allowedAt }): ConnectionView => {
          const api = apis.get(live.resources?.[0] ?? '');
          return {
            id,
            api: api?.name ?? live.resources?.[0] ?? null,
            scopes: describeScopes(live.scopes, api),
            note: notes.get(id) ?? null,
            allowedAt: iso(allowedAt),
          };
        });
      return {
        id: clientId,
        client: await readClient(table, clientId),
        scopes: [
          ...new Map(
            own.flatMap(({ scopes }) =>
              scopes.map((scope) => [scope.name, scope] as const),
            ),
          ).values(),
        ],
        grantedAt: own.at(-1)!.allowedAt,
        connections: own,
      };
    }),
  );
};

export const holdsConnection = async (
  table: GrantsTable,
  userId: string,
  id: string,
) =>
  (await liveOf(table, userId, [{ field: 'authorizationCodeId', value: id }]))
    .length > 0;

export const removeGrant = async (
  table: GrantsTable & Parameters<typeof notesIn>[0],
  userId: string,
  clientId: string,
): Promise<boolean> => {
  const where: Where = [
    { field: 'userId', value: userId },
    { field: 'clientId', value: clientId },
  ];
  const consent = await table.findOne({ model: 'oauthConsent', where });
  const live = await liveOf(table, userId, [
    { field: 'clientId', value: clientId },
  ]);
  if (!consent && live.length === 0) return false;
  await table.deleteMany({ model: 'oauthConsent', where });
  const pending = await dropPendingCodes(table, userId, clientId);
  await Promise.all(
    [REFRESH_TOKEN, 'oauthAccessToken'].map((model) =>
      table.updateMany({ model, where, update: { revoked: new Date() } }),
    ),
  );
  await notesIn(table).forget([
    ...live.map(({ authorizationCodeId }) => authorizationCodeId),
    ...pending,
  ]);
  return true;
};
