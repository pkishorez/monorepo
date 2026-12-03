import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { PluginName } from '@kestack/connect-plugin';
import {
  type Listing,
  Listings,
  sameListings,
} from '@kestack/connect-registry';
import {
  type AddSource,
  Registry,
  RegistryRefused,
} from '../contract/index.js';

export const RegistryState = Schema.Struct({
  locals: Listings,
  reserved: Schema.Array(Schema.String),
  adds: Schema.Finite,
});

const NAMED = Schema.Struct({ name: PluginName });

const isName = Schema.is(PluginName);

const hashOf = (text: string) =>
  createHash('sha256').update(text).digest('hex');

const listingOf = (name: string, adds: number): Listing => ({
  name,
  about: `${name}, a local Plugin of this fake Computer`,
  mcp: false,
  hash: hashOf(`${name}#${adds}`),
  minConnect: '0.0.0',
  ui: { component: false, html: true },
});

const nameOf = (source: AddSource) =>
  'path' in source
    ? basename(source.path)
    : basename(new URL(source.url).pathname.replace(/\/plugin\.json$/, ''));

const added = (
  state: SubscriptionRef.SubscriptionRef<RegistryState>,
  name: string,
) =>
  Effect.flatMap(SubscriptionRef.get(state), (now) => {
    if (!isName(name)) return Effect.fail(`${name} is not a Plugin name`);
    if (now.reserved.includes(name))
      return Effect.fail(`${name} is the name of an official Plugin`);
    const listing = listingOf(name, now.adds + 1);
    return Effect.as(
      SubscriptionRef.set(state, {
        ...now,
        adds: now.adds + 1,
        locals: [
          ...now.locals.filter((each) => each.name !== name),
          listing,
        ].sort((a, b) => (a.name < b.name ? -1 : 1)),
      }),
      listing,
    );
  });

const removed = (
  state: SubscriptionRef.SubscriptionRef<RegistryState>,
  name: string,
) =>
  SubscriptionRef.modify(state, (now) => [
    now.locals.some((each) => each.name === name),
    { ...now, locals: now.locals.filter((each) => each.name !== name) },
  ]);

export const registry = Fake.make({
  name: 'registry',
  state: RegistryState,
  initial: { locals: [], reserved: [], adds: 0 },
  controls: {
    Add: Fake.control(RegistryState, NAMED, ({ name }, state) =>
      Effect.asVoid(added(state, name)),
    ),
    Remove: Fake.control(RegistryState, NAMED, ({ name }, state) =>
      Effect.flatMap(removed(state, name), (was) =>
        was ? Effect.void : Effect.fail(`There is no local Plugin ${name}`),
      ),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Registry,
      Registry.of({
        locals: SubscriptionRef.changes(state).pipe(
          Stream.map((now) =>
            now.locals.filter((each) => !now.reserved.includes(each.name)),
          ),
          Stream.changesWith(sameListings),
        ),
        reserve: (names) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            reserved: [...names],
          })),
        add: (source) =>
          added(state, nameOf(source)).pipe(
            Effect.mapError((why) => new RegistryRefused({ why })),
          ),
        remove: (name) => removed(state, name),
        file: (hash, file) =>
          Effect.map(SubscriptionRef.get(state), (now) => {
            const found = now.locals.find((each) => each.hash === hash);
            if (found === undefined || file !== 'ui.html') return null;
            const body = new TextEncoder().encode(
              `<!doctype html><h1>${found.name}</h1>`,
            );
            return {
              body,
              size: body.byteLength,
              contentType: 'text/html; charset=utf-8',
              cacheControl: 'no-store',
            };
          }),
        package: (_, release) =>
          Effect.succeed(`/fake/cache/packages/${release.hash}`),
        prune: () => Effect.succeed([]),
      }),
    ),
});

export type RegistryState = typeof RegistryState.Type;
