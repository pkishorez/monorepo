import { Clock, Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { sameSecret } from '@kestack/connect-protocol/heartbeat';
import type { CreatedToken, McpToken } from '@kestack/connect-protocol/hub';
import type { TokenRecord } from './token.js';
import { cloudTable } from './table.js';

const PREFIX = 'kc_mcp_';

const SHAPE = /^kc_mcp_([a-f0-9]{16})_[A-Za-z0-9_-]{43}$/;

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const random = (size: number) => crypto.getRandomValues(new Uint8Array(size));

const hashOf = (token: string) =>
  Effect.promise(() =>
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)),
  ).pipe(Effect.map((digest) => hex(new Uint8Array(digest))));

const shownOf = (record: TokenRecord): McpToken => ({
  id: record.id,
  name: record.name,
  createdAt: record.createdAt,
});

const liveOf = (userId: string) =>
  Effect.gen(function* () {
    const found: Array<TokenRecord> = [];
    let after: Entity<TokenRecord> | undefined;
    while (true) {
      const { items, hasMore } = yield* cloudTable.tokens.query(
        'byOwner',
        { pk: { userId }, '>=': null },
        after === undefined ? {} : { after },
      );
      found.push(
        ...items.filter(({ meta }) => !meta._d).map(({ value }) => value),
      );
      after = items.at(-1);
      if (!hasMore || after === undefined) return found;
    }
  });

export const list = (userId: string) =>
  liveOf(userId).pipe(
    Effect.map((records) =>
      records
        .map(shownOf)
        .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1)),
    ),
    Effect.orDie,
  );

export const create = (userId: string, name: string) =>
  Effect.gen(function* () {
    const id = hex(random(8));
    const token = `${PREFIX}${id}_${base64url(random(32))}`;
    const createdAt = yield* Clock.currentTimeMillis;
    yield* cloudTable.tokens.insert({
      id,
      userId,
      name: name.trim(),
      hash: yield* hashOf(token),
      createdAt,
    });
    const created: CreatedToken = {
      id,
      name: name.trim(),
      createdAt,
      token,
    };
    return created;
  }).pipe(Effect.orDie);

export const revoke = (userId: string, id: string) =>
  Effect.gen(function* () {
    const existing = yield* cloudTable.tokens.get({ id });
    if (
      existing === null ||
      existing.meta._d ||
      existing.value.userId !== userId
    )
      return;
    yield* cloudTable.tokens.delete({ id });
  }).pipe(Effect.orDie);

export const userOf = (token: string) =>
  Effect.gen(function* () {
    const id = SHAPE.exec(token)?.[1];
    if (id === undefined) return null;
    const existing = yield* cloudTable.tokens.get({ id });
    if (existing === null || existing.meta._d) return null;
    return sameSecret(yield* hashOf(token), existing.value.hash)
      ? existing.value.userId
      : null;
  }).pipe(Effect.orDie);
