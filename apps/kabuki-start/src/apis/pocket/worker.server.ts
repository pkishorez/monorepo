import { Layer } from 'effect';
import { auth } from '@kestack/auth-toolkit/server';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeD1SQLite } from '@kestack/std-toolkit/db/sqlite/d1';
import { asCaller, ownCursor } from './access/index.ts';
import { PocketRpcs } from './shared/calls/index.ts';
import { Ledger } from './ledger/index.ts';
import { pocketTable } from './ledger/storage/index.ts';

interface Env {
  readonly AUTH_URL: string;
  readonly SITE_ORIGIN: string;
  readonly DB: D1Database;
}

const Handlers = PocketRpcs.toLayer({
  Wallets: ({ '>': after }) =>
    asCaller((userId) => Ledger.wallets(userId, ownCursor(after, userId))),
  Entries: ({ '>': after }) =>
    asCaller((userId) => Ledger.entries(userId, ownCursor(after, userId))),
  WalletEntries: ({ walletId, '>': after }) =>
    asCaller((userId) =>
      Ledger.walletEntries(userId, walletId, ownCursor(after, userId)),
    ),
  CreateWallet: (input) =>
    asCaller((userId) => Ledger.createWallet(userId, input)),
  RenameWallet: (input) =>
    asCaller((userId) => Ledger.renameWallet(userId, input)),
  Post: (input) => asCaller((userId) => Ledger.post(userId, input)),
  Transfer: (input) => asCaller((userId) => Ledger.transfer(userId, input)),
  DeleteEntry: (input) =>
    asCaller((userId) => Ledger.deleteEntry(userId, input)),
});

const corsFor = (request: Request, site: string): Record<string, string> =>
  request.headers.get('origin') === site
    ? {
        'access-control-allow-origin': site,
        'access-control-allow-credentials': 'true',
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers':
          request.headers.get('access-control-request-headers') ?? '',
        'access-control-max-age': '600',
        vary: 'Origin',
      }
    : { vary: 'Origin' };

export const serve = (
  guard: ReturnType<typeof auth.rpc>,
  site: string,
  database: D1Database,
) => {
  const table = SQLite.bind(pocketTable, {
    database: makeD1SQLite({ database }),
    mode: 'persistent',
  });
  const answer = server(
    PocketRpcs,
    Layer.mergeAll(Handlers.pipe(Layer.provide(table.layer)), guard),
  );
  return async (request: Request): Promise<Response> => {
    const cors = corsFor(request, site);
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: cors });
    const response = await answer(request);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(cors)) headers.set(name, value);
    return new Response(response.body, { status: response.status, headers });
  };
};

let served: ((request: Request) => Promise<Response>) | undefined;

export default {
  fetch: (request: Request, env: Env) =>
    (served ??= serve(
      auth.rpc({ url: env.AUTH_URL }),
      env.SITE_ORIGIN,
      env.DB,
    ))(request),
};
