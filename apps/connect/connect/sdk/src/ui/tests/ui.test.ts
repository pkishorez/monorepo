import { Effect, Fiber, Layer, Option, Queue, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import {
  NoteList,
  NoteRows,
  notesApp,
  notesServer,
} from '../../tests/notes.ts';
import {
  Computers,
  Files,
  FullScreen,
  Haptics,
  rowsTogether,
} from '../index.ts';

const run = <A, E>(test: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test).pipe(Effect.timeout('8 seconds')));

const device = Effect.gen(function* () {
  const { world, sdk } = notesApp();
  const built = yield* Layer.build(world.layer);
  const open = Layer.build(NoteRows.layer.pipe(Layer.provideMerge(sdk))).pipe(
    Effect.provideContext(built),
  );
  return { world, open };
});

const seen = <A>(changes: Stream.Stream<A>, holds: (now: A) => boolean) =>
  changes.pipe(
    Stream.filter(holds),
    Stream.runHead,
    Effect.map(Option.getOrThrow),
  );

const computersUntil = (away: ReadonlyArray<string>) =>
  Effect.flatMap(Computers, ({ changes }) =>
    seen(
      changes,
      ({ all }) =>
        all.length === 2 &&
        all.every(
          ({ computerId, reachable }) =>
            reachable !== away.includes(computerId),
        ),
    ),
  );

const readNotes = Effect.gen(function* () {
  const entry = Computers.readEach(NoteList);
  type Held = Parameters<Parameters<typeof entry.read>[0]['set']>[0];
  const sets = yield* Queue.unbounded<Held>();
  yield* Effect.forkScoped(
    entry.read({ set: (value) => Effect.asVoid(Queue.offer(sets, value)) }),
  );
  return (
    texts: ReadonlyArray<string>,
    status: ReturnType<typeof rowsTogether>['status'] = 'ready',
  ) =>
    Queue.take(sets).pipe(
      Effect.map(rowsTogether),
      Effect.repeat({
        until: (now) =>
          now.status === status &&
          now.rows
            .map(({ row }) => row.text)
            .sort()
            .join() === texts.join(),
      }),
      Effect.map(({ rows }) => rows.map(({ computer }) => computer)),
    );
});

const add = (computerId: string, text: string) =>
  notesServer.ask(computerId, (server) =>
    server.AddNote({ noteId: `${computerId}-${text}`, text }),
  );

describe('Computers', () => {
  it('says who is there, and when one goes away', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        const here = yield* computersUntil([]).pipe(Effect.provideContext(app));
        expect(here).toEqual({
          all: [
            { computerId: 'ada-macbook', name: 'Ada-MacBook', reachable: true },
            { computerId: 'ada-mini', name: 'Ada-Mini', reachable: true },
          ],
          chosen: null,
        });
        yield* world.control('connect', 'GoAway', { computerId: 'ada-mini' });
        yield* computersUntil(['ada-mini']).pipe(Effect.provideContext(app));
      }),
    ));

  it('remembers the chosen Computer when the App is opened again', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* device;
        yield* Effect.scoped(
          Effect.gen(function* () {
            const app = yield* open;
            yield* Effect.gen(function* () {
              const { choose, changes } = yield* Computers;
              yield* choose('ada-mini');
              yield* seen(changes, ({ chosen }) => chosen === 'ada-mini');
            }).pipe(Effect.provideContext(app));
          }),
        );
        const app = yield* open;
        const { changes } = yield* Computers.pipe(Effect.provideContext(app));
        const first = yield* seen(changes, () => true);
        expect(first.chosen).toBe('ada-mini');
      }),
    ));
});

describe('appServer', () => {
  it('refuses at once for a Computer that is away, by its name', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        yield* world.control('connect', 'GoAway', { computerId: 'ada-mini' });
        yield* Effect.gen(function* () {
          yield* computersUntil(['ada-mini']);
          expect(yield* Effect.flip(add('ada-mini', 'a'))).toMatchObject({
            _tag: 'Refused',
            why: 'Ada-Mini cannot be reached',
          });
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('refuses a call its Computer went away from', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          yield* computersUntil([]);
          yield* add('ada-mini', 'connected');
          const asked = yield* Effect.forkScoped(
            Effect.flip(
              notesServer.ask('ada-mini', (server) => server.WaitForEver()),
            ),
          );
          yield* Effect.sleep('50 millis');
          yield* world.control('connect', 'GoAway', { computerId: 'ada-mini' });
          expect((yield* Fiber.join(asked))._tag).toBe('Refused');
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('reaches a Computer that came back with another key', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          yield* computersUntil([]);
          yield* add('ada-mini', 'before');
          yield* world.control('connect', 'GoAway', { computerId: 'ada-mini' });
          yield* computersUntil(['ada-mini']);
          yield* world.control('connect', 'ComeBack', {
            computerId: 'ada-mini',
          });
          yield* computersUntil([]);
          expect((yield* add('ada-mini', 'after')).value.text).toBe('after');
        }).pipe(Effect.provideContext(app));
      }),
    ));
});

describe('rows', () => {
  it('shows every Computer’s rows, each with its Computer, and each change as it comes', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          const notes = yield* readNotes;
          yield* computersUntil([]);
          yield* add('ada-macbook', 'a');
          yield* add('ada-mini', 'b');
          expect((yield* notes(['a', 'b'])).map(({ name }) => name)).toEqual([
            'Ada-MacBook',
            'Ada-Mini',
          ]);
          yield* (yield* Computers).choose('ada-mini');
          yield* notes(['b']);
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('keeps what a Computer said while it is away, and carries on when it is back', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          const notes = yield* readNotes;
          yield* computersUntil([]);
          yield* add('ada-mini', 'a');
          yield* notes(['a']);
          yield* world.control('connect', 'GoAway', { computerId: 'ada-mini' });
          yield* computersUntil(['ada-mini']);
          yield* add('ada-macbook', 'b');
          yield* notes(['a', 'b']);
          yield* world.control('connect', 'ComeBack', {
            computerId: 'ada-mini',
          });
          yield* computersUntil([]);
          yield* add('ada-mini', 'c');
          yield* notes(['a', 'b', 'c']);
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('opens with no Computer reachable on what the device kept', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        yield* Effect.scoped(
          Effect.gen(function* () {
            const app = yield* open;
            yield* Effect.gen(function* () {
              const notes = yield* readNotes;
              yield* computersUntil([]);
              yield* add('ada-mini', 'a');
              yield* notes(['a']);
            }).pipe(Effect.scoped, Effect.provideContext(app));
          }),
        );
        for (const computerId of ['ada-macbook', 'ada-mini'])
          yield* world.control('connect', 'GoAway', { computerId });
        const app = yield* open;
        yield* Effect.gen(function* () {
          const notes = yield* readNotes;
          yield* computersUntil(['ada-macbook', 'ada-mini']);
          yield* notes(['a']);
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('is not held back by a Computer that is away and was never read', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        yield* world.control('connect', 'GoAway', { computerId: 'ada-mini' });
        const app = yield* open;
        yield* Effect.gen(function* () {
          const notes = yield* readNotes;
          yield* computersUntil(['ada-mini']);
          yield* notes([]);
          yield* world.control('connect', 'GoAway', {
            computerId: 'ada-macbook',
          });
          yield* (yield* Computers).choose('ada-mini');
          yield* notes([], 'away');
        }).pipe(Effect.provideContext(app));
      }),
    ));
});

const FILM = { computerId: 'ada-mini', path: 'films/one.mp4' };

const status = (tag: string) =>
  Effect.flatMap(Files, ({ kept }) =>
    seen(kept, ([file]) => file?.status._tag === tag),
  );

describe('Files', () => {
  it('opens a file on its Computer, then the kept one, released with its Scope', () =>
    run(
      Effect.gen(function* () {
        const released = vi.spyOn(URL, 'revokeObjectURL');
        const { world, open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          const files = yield* Files;
          yield* computersUntil([]);
          expect(yield* files.open(FILM)).toMatch(
            /^http:\/\/10\.0\.0\.5:4100\/files\/films\/one\.mp4\?key=ada-mini-\d+$/,
          );
          yield* world.control('connect', 'HoldFiles', {});
          yield* files.keep({ ...FILM, title: 'One' });
          yield* status('Downloading');
          yield* world.control('connect', 'LetFilesGo', {});
          expect(yield* status('Kept')).toEqual([
            { ...FILM, title: 'One', status: { _tag: 'Kept', size: 20 } },
          ]);
          yield* world.control('connect', 'GoAway', { computerId: 'ada-mini' });
          yield* computersUntil(['ada-mini']);
          const address = yield* Effect.scoped(
            Effect.gen(function* () {
              const kept = yield* files.open(FILM);
              expect(
                yield* Effect.promise(() =>
                  fetch(kept).then((answer) => answer.text()),
                ),
              ).toBe('The film on ada-mini');
              expect(released).not.toHaveBeenCalled();
              return kept;
            }),
          );
          expect(released).toHaveBeenCalledWith(address);
          yield* files.forget(FILM);
          yield* seen(files.kept, (now) => now.length === 0);
          expect((yield* Effect.flip(files.open(FILM))).why).toBe(
            'Ada-Mini cannot be reached, and this file is not kept on this device',
          );
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('says so when the Computer has no such file', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          const files = yield* Files;
          yield* files.keep({ ...FILM, path: 'films/two.mp4', title: 'Two' });
          yield* status('Failed');
        }).pipe(Effect.provideContext(app));
      }),
    ));
});

const connectState = (
  world: ReturnType<typeof notesApp>['world'],
  holds: (state: Record<string, unknown>) => boolean,
) =>
  seen(
    Stream.map(
      world.fakes,
      (fakes) =>
        (fakes.find(({ name }) => name === 'connect')?.value ?? {}) as Record<
          string,
          unknown
        >,
    ),
    holds,
  );

describe('the device', () => {
  it('fills the screen until it is closed, or Back is pressed', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        const { untilBack } = yield* FullScreen.pipe(
          Effect.provideContext(app),
        );
        const filling = (screens: number) =>
          connectState(
            world,
            ({ fullScreens }) =>
              Array.isArray(fullScreens) && fullScreens.length === screens,
          );
        const list = yield* Effect.forkScoped(untilBack);
        yield* filling(1);
        const page = yield* Effect.forkScoped(untilBack);
        yield* filling(2);
        yield* world.control('connect', 'PressBack', {});
        yield* Fiber.join(page);
        yield* filling(1);
        yield* Fiber.interrupt(list);
        yield* filling(0);
      }),
    ));

  it('plays a haptic', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        const { play } = yield* Haptics.pipe(Effect.provideContext(app));
        yield* play('success');
        yield* connectState(world, ({ haptics }) => `${haptics}` === 'success');
      }),
    ));
});
