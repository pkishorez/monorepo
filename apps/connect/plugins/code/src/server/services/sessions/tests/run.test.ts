import { Context, Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Harness, Where } from '../../../../plugin.ts';
import { fakeEdges } from '../../../fake.ts';
import { sessionOf, withStore } from '../../../tests/world.ts';
import { Disk } from '../../disk/contract/index.ts';
import type {
  Drivers,
  HarnessesService,
  Out,
} from '../../harnesses/contract/index.ts';
import { openProjects } from '../../projects/real/projects.ts';
import type { StoreService } from '../../store/contract/index.ts';
import { openRun } from '../real/run/run.ts';
import { openTurns } from '../real/run/turns.ts';

type Create = () => Stream.Stream<Out, string>;

const driverOf = (create: Create) => ({
  create,
  send: create,
  fork: null,
  aside: null,
  cancel: () => Effect.void,
  questions: () => Stream.empty,
  answer: () => Effect.succeed('notAsked' as const),
  apply: () => Effect.void,
  skills: () => Effect.succeed([]),
});

const harnesses = {
  isEnabled: () => Effect.succeed(true),
  ask: () => Effect.fail('no title here'),
} as unknown as HarnessesService;

const SETTINGS = {
  model: 'default',
  effort: null,
  permission: 'auto',
} as const;

const inRun = <A, E>(
  create: Create,
  test: (world: {
    readonly store: StoreService;
    readonly start: (where: Where) => Effect.Effect<unknown, unknown>;
    readonly files: Set<string>;
    readonly ever: Array<string>;
  }) => Effect.Effect<A, E>,
) =>
  withStore((store) =>
    Effect.gen(function* () {
      const built = yield* Layer.build(fakeEdges({ linger: '1 millis' }));
      const disk = Context.get(built, Disk);
      const files = new Set<string>();
      const ever: Array<string> = [];
      const edges = Context.add(
        built,
        Disk,
        Disk.of({
          ...disk,
          save: (path, bytes) =>
            Effect.andThen(
              Effect.sync(() => {
                files.add(path);
                ever.push(path);
              }),
              disk.save(path, bytes),
            ),
          remove: (path) =>
            Effect.andThen(
              Effect.sync(() => {
                for (const file of files)
                  if (file.startsWith(`${path}/`)) files.delete(file);
              }),
              disk.remove(path),
            ),
        }),
      );
      const projects = yield* openProjects(store).pipe(
        Effect.provideContext(edges),
      );
      const project = (yield* projects.open('~/code/app')).value;
      const driver = driverOf(create);
      const drivers: Drivers = {
        claude: driver,
        codex: driver,
        antigravity: driver,
      } satisfies Record<Harness, unknown>;
      const run = yield* openRun({ store, projects, harnesses, drivers }).pipe(
        Effect.provideContext(edges),
      );
      return yield* test({
        store,
        files,
        ever,
        start: (where) =>
          run
            .start({
              id: 'S1',
              project: project.id,
              where,
              harness: 'claude',
              settings: SETTINGS,
              text: 'hello',
              attachments: [
                { name: 'notes.txt', type: 'text/plain', data: 'aGk=' },
              ],
            })
            .pipe(Stream.runCollect),
      });
    }),
  );

const here: Where = { _tag: 'Here' };

const instant: Create = () =>
  Stream.make<ReadonlyArray<Out>>(
    { _tag: 'Started', id: 'native-1' },
    { _tag: 'Ended', status: 'completed' },
  );

const PROMPT = { text: 'hello', images: [], files: [], resumed: false };

describe('a turn begun', () => {
  it('still says how it started after it has already ended', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const driver = driverOf(instant);
        const turns = yield* openTurns(store, {
          claude: driver,
          codex: driver,
          antigravity: driver,
        });
        const session = sessionOf('S1', { native: null });
        yield* store.sessions.insert(session);
        const begun = yield* turns.send(session, PROMPT);
        yield* begun!.ended;
        expect((yield* store.sessions.get('S1'))?.value.state).toBe('idle');
        expect(yield* begun!.started).toBe('native-1');
      }),
    ));

  it('gives the reason a turn failed at once', () =>
    withStore((store) =>
      Effect.gen(function* () {
        const driver = driverOf(() => Stream.fail('no way in'));
        const turns = yield* openTurns(store, {
          claude: driver,
          codex: driver,
          antigravity: driver,
        });
        const session = sessionOf('S1', { native: null });
        yield* store.sessions.insert(session);
        const begun = yield* turns.send(session, PROMPT);
        yield* begun!.ended;
        expect(yield* Effect.flip(begun!.started)).toBe('no way in');
      }),
    ));
});

describe('starting a Session', () => {
  it('reports a turn that ends at once as started', () =>
    inRun(instant, ({ store, start, files }) =>
      Effect.gen(function* () {
        const steps = [...((yield* start(here)) as Iterable<{ _tag: string }>)];
        expect(steps.at(-1)?._tag).toBe('Started');
        const session = yield* store.sessions.get('S1');
        expect(session?.value.native).toBe('native-1');
        expect(files.size).toBe(1);
      }),
    ));

  it('says why a harness failed at once, and leaves no Session, records or attachments', () =>
    inRun(
      () => Stream.fail('no way in'),
      ({ store, start, files }) =>
        Effect.gen(function* () {
          const failed = yield* Effect.flip(start(here));
          expect(failed).toMatchObject({
            _tag: 'HarnessFailed',
            why: 'no way in',
          });
          expect(yield* store.sessions.get('S1')).toBeNull();
          expect(yield* store.records.findLast('S1', () => true)).toBeNull();
          expect([...files]).toEqual([]);
        }),
    ));

  it('saves no attachments when its Where is refused', () =>
    inRun(
      () => Stream.never,
      ({ start, ever }) =>
        Effect.gen(function* () {
          const failed = yield* Effect.flip(
            start({ _tag: 'Branch', branch: 'nowhere', worktree: false }),
          );
          expect(failed).toMatchObject({ _tag: 'WhereBlocked' });
          expect(ever).toEqual([]);
        }),
    ));
});
