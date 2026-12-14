import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Effect, type Scope, Stream } from 'effect';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { HostRefused } from '@kestack/connect-host-contract';
import { Cloud, type Listing } from '@kestack/connect-hub/testing';
import {
  AddTodo,
  hubCloudLayer,
  openFrame,
  titlesIn,
  todos,
} from '../frame.ts';
import {
  CONNECT,
  credentialOf,
  DEV,
  GRACE,
  makeWorld,
  mcpCall,
  ready,
  type World,
} from '../world.ts';

let world: World;
let mac: Awaited<ReturnType<World['computer']>>;
let id: string;

beforeAll(async () => {
  world = await makeWorld('todos');
  world.signIn(DEV);
  mac = await world.computer('mac', { heartbeatEvery: 1000 });
  ({ id } = await world.connection());
  await world.hub((hub) =>
    hub.Install({ id, plugin: 'todos', runner: 'process' }),
  );
  await world.connection(ready('todos'), { timeout: 120_000 });
}, 180_000);

afterAll(() => world.close());

const eventually = (assertion: () => void, timeout = 30_000) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout, interval: 100 }));

const hubOf = (account: string) =>
  Effect.gen(function* () {
    const cloud = yield* Cloud;
    let now: Listing | undefined;
    yield* Effect.forkScoped(
      Stream.runForEach(cloud.listing(account), (listing) =>
        Effect.sync(() => void (now = listing)),
      ),
    );
    return {
      cloud,
      computers: () => (now?._tag === 'Listed' ? now.computers : []),
    };
  });

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope | Cloud>) =>
  Effect.runPromise(
    effect.pipe(Effect.provide(hubCloudLayer(CONNECT)), Effect.scoped),
  );

const titlesOnDisk = () => {
  const file = join(mac.plugins, 'todos', 'data', 'plugin.db');
  if (!existsSync(file)) return [];
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map(({ name }) => String(name));
    return tables
      .flatMap((name) => db.prepare(`SELECT * FROM "${name}"`).all())
      .map((row) => JSON.stringify(row))
      .flatMap((text) =>
        ['Buy milk', 'Buy bread'].filter((title) => text.includes(title)),
      )
      .sort();
  } finally {
    db.close();
  }
};

describe('todos, from the Hub to a Computer and back', () => {
  it('shows a signed-in person their Computer, online and running todos', () =>
    live(
      Effect.gen(function* () {
        const hub = yield* hubOf(DEV.id);
        yield* eventually(() =>
          expect(hub.computers()).toEqual([
            expect.objectContaining({
              id,
              name: 'Testing mac',
              online: true,
              plugins: [
                expect.objectContaining({
                  plugin: 'todos',
                  on: true,
                  status: { _tag: 'Ready' },
                }),
              ],
            }),
          ]),
        );
      }),
    ));

  it(
    'connects the todos frame; a todo added through the kit lands in the Computer’s table and comes back through the Replica',
    () =>
      live(
        Effect.gen(function* () {
          const { cloud } = yield* hubOf(DEV.id);
          const frame = yield* openFrame({
            plugin: 'todos',
            account: DEV.id,
            cloud,
          });
          const shelf = yield* frame.follow(id);
          yield* eventually(() =>
            expect(titlesIn(shelf.root.data.todos.value)).toEqual([]),
          );
          const added = yield* AddTodo({
            computer: id,
            input: { title: 'Buy milk' },
          }).pipe(Effect.provideContext(frame.kit));
          expect(added).toMatchObject({ title: 'Buy milk', done: false });
          yield* eventually(() =>
            expect(titlesIn(shelf.root.data.todos.value)).toEqual(['Buy milk']),
          );
          expect(titlesOnDisk()).toEqual(['Buy milk']);

          const credential = yield* Effect.promise(() =>
            credentialOf(world, 'todos'),
          );
          const bread = yield* Effect.promise(() =>
            mcpCall(world, credential, 'todos__add_todo', {
              title: 'Buy bread',
              computer: id,
            }),
          );
          expect(bread.isError ?? false).toBe(false);
          yield* eventually(() =>
            expect(titlesIn(shelf.root.data.todos.value)).toEqual([
              'Buy bread',
              'Buy milk',
            ]),
          );
          expect(
            (yield* todos
              .on(id)
              .list_todos()
              .pipe(Effect.provideContext(frame.kit))).todos.map(
              ({ title }) => title,
            ),
          ).toEqual(expect.arrayContaining(['Buy bread', 'Buy milk']));
        }),
      ),
    90_000,
  );

  it(
    'shows a Computer whose Tunnel is down as offline, and online again once back',
    () =>
      live(
        Effect.gen(function* () {
          const hub = yield* hubOf(DEV.id);
          yield* eventually(() =>
            expect(hub.computers()[0]?.online).toBe(true),
          );
          mac.unplug();
          yield* eventually(
            () => expect(hub.computers()[0]?.online).toBe(false),
            60_000,
          );
          mac.plugBack();
          yield* eventually(
            () => expect(hub.computers()[0]?.online).toBe(true),
            60_000,
          );
        }),
      ),
    150_000,
  );

  it('shows a second account none of it, and its frame cannot reach it', () =>
    live(
      Effect.gen(function* () {
        world.signIn(GRACE);
        const hub = yield* hubOf(GRACE.id);
        yield* eventually(() => expect(hub.computers()).toEqual([]));
        const frame = yield* openFrame({
          plugin: 'todos',
          account: GRACE.id,
          cloud: hub.cloud,
        });
        expect(
          yield* Effect.flip(
            frame.host.call({ computer: id, action: 'list_todos' }),
          ),
        ).toBeInstanceOf(HostRefused);
        expect(
          yield* Effect.flip(
            hub.cloud.call(
              { plugin: 'todos', account: GRACE.id },
              { computer: id, action: 'list_todos' },
            ),
          ),
        ).toMatchObject({ _tag: 'Refused' });
      }).pipe(Effect.ensuring(Effect.sync(() => world.signIn(DEV)))),
    ));
});
