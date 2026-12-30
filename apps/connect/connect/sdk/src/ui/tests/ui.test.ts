import { Effect, Fiber, Layer, Option, Queue, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { feedback } from '@kestack/web-platform/ui/foundations';
import {
  AddNote,
  Count,
  DeleteNote,
  Longest,
  Notes,
  notesApp,
  replicaLayer,
  WaitForEver,
} from '../../tests/notes.ts';
import {
  Computers,
  Files,
  Haptics,
  howIsThing,
  thingLine,
  rowsTogether,
  Screen,
  Things,
} from '../index.ts';

const run = <A, E>(test: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test).pipe(Effect.timeout('8 seconds')));

const device = Effect.gen(function* () {
  const { world, sdk } = notesApp();
  const built = yield* Layer.build(world.layer);
  const open = Layer.build(replicaLayer.pipe(Layer.provideMerge(sdk))).pipe(
    Effect.provideContext(built),
  );
  return { world, open };
});

const seen = <A, R>(
  changes: Stream.Stream<A, never, R>,
  holds: (now: A) => boolean,
) =>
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
  const entry = Computers.readEach(Notes.all);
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
  AddNote.effect.run({ computerId, noteId: `${computerId}-${text}`, text });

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

describe('a mutation', () => {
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
            Effect.flip(WaitForEver.effect.run({ computerId: 'ada-mini' })),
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

describe('a collection', () => {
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

describe('a mutation', () => {
  it('changes the rows at once, and takes the change back when it is refused', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          const notes = yield* readNotes;
          yield* computersUntil([]);
          yield* add('ada-mini', 'a');
          yield* notes(['a']);
          expect(yield* Effect.flip(add('ada-mini', ''))).toMatchObject({
            _tag: 'Refused',
            why: 'A note says something',
          });
          yield* notes(['a']);
          yield* DeleteNote.effect.run({
            computerId: 'ada-mini',
            noteId: 'ada-mini-a',
          });
          yield* notes([]);
        }).pipe(Effect.provideContext(app));
      }),
    ));
});

describe('a single', () => {
  it('is asked for with its input, and says why it has no answer', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          yield* computersUntil([]);
          yield* add('ada-mini', 'a long one');
          const at = (atLeast: number) =>
            Longest.effect.snapshot({ computerId: 'ada-mini', atLeast });
          expect(yield* at(4)).toMatchObject({ value: { text: 'a long one' } });
          expect(yield* at(40)).toMatchObject({
            _tag: 'Failure',
            error: { why: 'No note is that long' },
          });
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('is followed as it changes when it is live', () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          yield* computersUntil([]);
          const counts = Count.effect.stream({ computerId: 'ada-mini' });
          const until = (notes: number) =>
            seen(
              counts,
              (read) => read._tag === 'Success' && read.value.notes === notes,
            );
          yield* until(0);
          const second = yield* Effect.forkScoped(until(2));
          yield* add('ada-mini', 'a');
          yield* add('ada-mini', 'b');
          yield* Fiber.join(second);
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
            { ...FILM, status: { _tag: 'Kept', size: 20 } },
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
  it('holds the screen until the App lets go, or Back is pressed', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        const { untilBack } = yield* Screen.pipe(Effect.provideContext(app));
        const holding = (count: number) =>
          connectState(
            world,
            ({ holds }) => Array.isArray(holds) && holds.length === count,
          );
        const list = yield* Effect.forkScoped(untilBack);
        yield* holding(1);
        const page = yield* Effect.forkScoped(untilBack);
        yield* holding(2);
        yield* world.control('connect', 'PressBack', {});
        yield* Fiber.join(page);
        yield* holding(1);
        yield* Fiber.interrupt(list);
        yield* holding(0);
      }),
    ));

  it('plays a haptic of its own, and what its components ask for', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        const { play } = yield* Haptics.pipe(Effect.provideContext(app));
        yield* play('success');
        feedback('press');
        yield* connectState(
          world,
          ({ haptics }) => `${haptics}` === 'success,firm',
        );
      }),
    ));
});

describe('the thing the address names', () => {
  const MILK = { collection: 'Notes', id: 'milk', computerId: 'ada-mini' };

  it('is told, shows its Computer, and is left again', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          const computers = yield* Computers;
          const things = yield* Things;
          yield* computers.choose('ada-macbook');
          yield* seen(
            computers.changes,
            ({ chosen }) => chosen === 'ada-macbook',
          );
          yield* world.control('connect', 'OpenThing', MILK);
          expect(yield* seen(things.changes, (now) => now !== null)).toEqual(
            MILK,
          );
          yield* seen(computers.changes, ({ chosen }) => chosen === 'ada-mini');
          yield* things.leave;
          yield* seen(things.changes, (now) => now === null);
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('is what the App says it shows, until it is left', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          const things = yield* Things;
          yield* things.show(MILK);
          yield* connectState(world, ({ thing }) => thing !== null);
          expect(yield* seen(things.changes, (now) => now !== null)).toEqual(
            MILK,
          );
          yield* world.control('connect', 'LeaveThing', {});
          yield* seen(things.changes, (now) => now === null);
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('leaves all Computers shown when no one was chosen', () =>
    run(
      Effect.gen(function* () {
        const { world, open } = yield* device;
        const app = yield* open;
        yield* Effect.gen(function* () {
          const computers = yield* Computers;
          const things = yield* Things;
          yield* world.control('connect', 'OpenThing', MILK);
          yield* seen(things.changes, (now) => now !== null);
          const now = yield* seen(computers.changes, () => true);
          expect(now.chosen).toBeNull();
        }).pipe(Effect.provideContext(app));
      }),
    ));

  it('is there, gone, away or looked for', () => {
    const computers = (...all: ReadonlyArray<string>) => ({
      all: all.map((computerId) => ({
        computerId,
        name: computerId,
        reachable: true,
      })),
      chosen: null,
    });
    const read = (value: ReadonlyArray<string>, stale = false) =>
      ({
        _tag: 'Success',
        value,
        fetching: stale,
        stale,
        paused: false,
        hasOlder: false,
        loadingOlder: false,
        at: 0,
      }) as const;
    const how = (
      now: ReturnType<typeof read> | { readonly _tag: 'Pending' },
      reachable = true,
    ) =>
      howIsThing(
        MILK,
        computers('ada-mini'),
        [{ computerId: 'ada-mini', name: 'Ada-Mini', reachable, read: now }],
        (id) => id,
      );
    expect(how(read(['milk']))).toBe('there');
    expect(how(read(['milk'], true), false)).toBe('there');
    expect(how(read(['bread']))).toBe('gone');
    expect(how(read(['bread'], true))).toBe('looking');
    expect(how({ _tag: 'Pending' })).toBe('looking');
    expect(how(read(['bread']), false)).toBe('away');
    expect(howIsThing(MILK, computers('ada-macbook'), [], () => '')).toBe(
      'gone',
    );
    expect(howIsThing(MILK, null, null, () => '')).toBe('looking');
    const line = (how: Parameters<typeof thingLine>[0]) =>
      thingLine(how, 'note', MILK, computers('ada-mini'));
    expect(line('gone')).toBe('This note isn’t there any more');
    expect(line('away')).toBe('This note shows once ada-mini is back');
    expect([line('there'), line('looking')]).toEqual([null, null]);
  });
});
