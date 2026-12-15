import { Effect, Layer, type Scope, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  Plugin,
  Replica,
  Transport,
  Transports,
} from '@kestack/connect-plugin/ui';
import { type Item } from '../../../actions.ts';
import {
  Items,
  MoveItem,
  RemoveItem,
  RenameFolder,
  RetryItem,
  TrimItem,
  WantItem,
  WatchedItem,
} from '../index.ts';

const ADA = [{ id: 'ada', name: 'Ada-MacBook', online: true }];

const computer = 'ada';

const before: Item = {
  id: 'talk',
  kind: 'video',
  want: 'ready',
  url: 'https://example.com/talk',
  title: 'Talk',
  source: 'example.com',
  about: '',
  picture: null,
  framed: false,
  next: true,
  folder: null,
  placedAt: 1,
  watched: 0,
  savedAt: 1,
  readyAt: 1,
  state: 'ready',
  progress: 1,
  error: null,
  duration: null,
  language: null,
  file: null,
  fileUrl: null,
  size: null,
  edit: null,
  trimmedUrl: null,
};

const after: Item = { ...before, title: 'As its Computer answered' };

const at = { computer, id: before.id };

const listOnceThen = (answer: unknown) => {
  let lists = 0;
  const transport = Layer.effect(
    Transport,
    Effect.map(Transport, (given) => ({
      ...given,
      call: () => Effect.succeed(answer as never),
      stream: () =>
        Stream.suspend(() => {
          lists += 1;
          return lists === 1
            ? Stream.concat(Stream.make([before] as never), Stream.never)
            : Stream.fail({
                _tag: 'HostRefused',
                why: 'the list is down',
              } as never);
        }),
    })),
  ).pipe(Layer.provide(Transports.fake({ computers: ADA })));
  return { transport, lists: () => lists };
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const keeps = (
  run: Effect.Effect<unknown, unknown, any>,
  answer: unknown,
  after: ReadonlyArray<unknown>,
) =>
  live(
    Effect.gen(function* () {
      const { transport, lists } = listOnceThen(answer);
      const context = yield* Layer.build(
        Plugin.layer({ transport, collections: [Items] }),
      );
      const shown = yield* Effect.gen(function* () {
        const rows = (yield* Items).at({ computer });
        const reading = rows.subscribeChanges(() => undefined, {
          includeInitialState: true,
        });
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => reading.unsubscribe()),
        );
        while (rows.size === 0) yield* Effect.sleep('1 millis');
        yield* run.pipe(Effect.timeout('2 seconds'));
        return rows.toArray.map(Replica.value);
      }).pipe(Effect.provideContext(context as never));
      expect(shown).toEqual(after);
      expect(lists()).toBe(1);
    }) as Effect.Effect<void, never, Scope.Scope>,
  );

describe('a change its Computer answered, with no new list', () => {
  const edits = {
    MoveItem: MoveItem.effect.run({ ...at, next: false }),
    WatchedItem: WatchedItem.effect.run({ ...at, watched: 0.5 }),
    RetryItem: RetryItem.effect.run(at),
    WantItem: WantItem.effect.run({ ...at, want: 'summary' }),
    TrimItem: TrimItem.effect.run({ ...at, choice: 'light' }),
  };

  for (const [name, edit] of Object.entries(edits))
    it(`stays, by ${name}`, () => keeps(edit, after, [after]));

  it('stays, by RenameFolder', () =>
    keeps(
      RenameFolder.effect.run({ computer, from: 'a', to: 'b', ids: ['talk'] }),
      { items: [after] },
      [after],
    ));

  it('stays, by RemoveItem', () =>
    keeps(RemoveItem.effect.run(at), { removed: 'talk' }, []));
});
