import { Deferred, Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Harness, SessionState, Where } from '../../../contract/index.ts';
import { records, sessions } from '../../db/index.ts';
import type { Drivers, Out } from '../../services/harnesses/contract/index.ts';
import { sessionOf } from '../../tests/world.ts';
import { checked, inCode, type Opened, type Opening } from './code.ts';

type Create = () => Stream.Stream<Out, string>;

const driverOf = (
  create: Create,
  cancel: Effect.Effect<void> = Effect.void,
) => ({
  create,
  send: create,
  fork: null,
  aside: null,
  cancel: () => cancel,
  questions: () => Stream.empty,
  answer: () => Effect.succeed('notAsked' as const),
  apply: () => Effect.void,
  skills: () => Effect.succeed([]),
});

const driving = (
  create: Create,
  cancel?: Effect.Effect<void>,
): NonNullable<Opening['harnesses']> => {
  const driver = driverOf(create, cancel);
  const drivers: Drivers = {
    claude: driver,
    codex: driver,
    antigravity: driver,
  } satisfies Record<Harness, unknown>;
  return (fake) => ({
    ...fake,
    ask: () => Effect.fail('no title here'),
    drivers,
  });
};

const SETTINGS = {
  model: 'default',
  effort: null,
  permission: 'auto',
} as const;

const here: Where = { _tag: 'Here' };

const instant: Create = () =>
  Stream.make<ReadonlyArray<Out>>(
    { _tag: 'Started', id: 'native-1' },
    { _tag: 'Ended', status: 'completed' },
  );

const running = Effect.map(Deferred.make<void>(), (stopped) => ({
  create: (() =>
    Stream.concat(
      Stream.make<ReadonlyArray<Out>>({ _tag: 'Started', id: 'native-1' }),
      Stream.fromEffect(
        Effect.as(Deferred.await(stopped), {
          _tag: 'Ended' as const,
          status: 'cancelled' as const,
        }),
      ),
    )) satisfies Create,
  cancel: Effect.asVoid(Deferred.succeed(stopped, undefined)),
}));

const startedOnly: Create = () =>
  Stream.concat(
    Stream.make<ReadonlyArray<Out>>({ _tag: 'Started', id: 'native-1' }),
    Stream.never,
  );

const ready = ({ code }: Opened) =>
  Effect.gen(function* () {
    yield* checked(code.harnesses());
    yield* code.enableHarness({ harness: 'claude' });
    return (yield* code.openProject({ path: '~/code/app' })).value;
  });

const startIn = (
  opened: Opened,
  project: { readonly id: string },
  where: Where = here,
) =>
  Effect.gen(function* () {
    return [
      ...(yield* opened.code
        .startSession({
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
        .pipe(Stream.runCollect)),
    ];
  });

const start = (opened: Opened, where: Where = here) =>
  Effect.flatMap(ready(opened), (project) => startIn(opened, project, where));

const stateIs = (opened: Opened, session: string, state: SessionState) =>
  Stream.runHead(
    opened.code
      .sessions({ after: null })
      .pipe(
        Stream.filter((batch) =>
          batch.some(
            ({ value }) => value.id === session && value.state === state,
          ),
        ),
      ),
  );

const runningOn = (opened: Opened, harness: Harness) =>
  Effect.map(
    opened.root.until(() => true),
    (code) => {
      if (code._tag !== 'Open') return [];
      const child = code.children.harnesses.find(
        ({ model }) => model.harness === harness,
      );
      return child?._tag === 'Ready'
        ? child.children.sessions.map(({ model }) => model.session)
        : [];
    },
  );

const tracked = () => {
  const files = new Set<string>();
  const ever: Array<string> = [];
  const disk: NonNullable<Opening['disk']> = (memory) => ({
    ...memory,
    save: (path, bytes) =>
      Effect.andThen(
        Effect.sync(() => {
          files.add(path);
          ever.push(path);
        }),
        memory.save(path, bytes),
      ),
    remove: (path) =>
      Effect.andThen(
        Effect.sync(() => {
          for (const file of files)
            if (file.startsWith(`${path}/`)) files.delete(file);
        }),
        memory.remove(path),
      ),
  });
  return { files, ever, disk };
};

describe('a turn begun', () => {
  it('still says how it started after it has already ended', () =>
    inCode(
      (opened) =>
        Effect.gen(function* () {
          yield* ready(opened);
          yield* sessions.insert(sessionOf('S1', { native: null }));
          const prompt = yield* opened.code.send({
            session: 'S1',
            text: 'hello',
            attachments: [],
          });
          expect(prompt).not.toBeNull();
          yield* stateIs(opened, 'S1', 'idle');
          expect((yield* sessions.get('S1'))?.value.native).toBe('native-1');
        }),
      { harnesses: driving(instant) },
    ));

  it('keeps the reason a turn failed at once', () =>
    inCode(
      (opened) =>
        Effect.gen(function* () {
          yield* ready(opened);
          yield* sessions.insert(sessionOf('S1', { native: null }));
          yield* opened.code.send({
            session: 'S1',
            text: 'hello',
            attachments: [],
          });
          yield* stateIs(opened, 'S1', 'failed');
          const error = yield* records.findLast(
            'S1',
            (row) => row.writer === 'code',
          );
          expect(JSON.parse(error!.record)).toEqual({
            type: 'error',
            message: 'no way in',
          });
        }),
      { harnesses: driving(() => Stream.fail('no way in')) },
    ));
});

describe('starting a Session', () => {
  it('reports a turn that ends at once as started', () => {
    const { files, disk } = tracked();
    return inCode(
      (opened) =>
        Effect.gen(function* () {
          const steps = yield* start(opened);
          expect(steps.at(-1)?._tag).toBe('Started');
          const session = yield* sessions.get('S1');
          expect(session?.value.native).toBe('native-1');
          expect(files.size).toBe(1);
        }),
      { harnesses: driving(instant), disk },
    );
  });

  it('says why a harness failed at once, and leaves no Session, records or attachments', () => {
    const { files, disk } = tracked();
    return inCode(
      (opened) =>
        Effect.gen(function* () {
          const failed = yield* Effect.flip(start(opened));
          expect(failed).toMatchObject({
            _tag: 'HarnessFailed',
            why: 'no way in',
          });
          expect(yield* sessions.get('S1')).toBeNull();
          expect(yield* records.findLast('S1', () => true)).toBeNull();
          expect([...files]).toEqual([]);
        }),
      { harnesses: driving(() => Stream.fail('no way in')), disk },
    );
  });

  it('saves no attachments when its Where is refused', () => {
    const { ever, disk } = tracked();
    return inCode(
      (opened) =>
        Effect.gen(function* () {
          const failed = yield* Effect.flip(
            start(opened, {
              _tag: 'Branch',
              branch: 'nowhere',
              worktree: false,
            }),
          );
          expect(failed).toMatchObject({ _tag: 'WhereBlocked' });
          expect(ever).toEqual([]);
        }),
      { harnesses: driving(() => Stream.never), disk },
    );
  });
});

describe('starting a Session where git fails', () => {
  it('says why git failed making its worktree, and leaves no Session', () =>
    inCode(
      (opened) =>
        Effect.gen(function* () {
          yield* opened.knob('git', 'FailNext', {
            step: 'addWorktree',
            kind: 'locked',
            half: true,
          });
          const failed = yield* Effect.flip(
            start(opened, {
              _tag: 'NewBranch',
              name: 'half',
              base: 'main',
              worktree: true,
            }),
          );
          expect(failed).toMatchObject({ _tag: 'GitFailed' });
          expect(yield* sessions.get('S1')).toBeNull();
        }),
      { harnesses: driving(instant) },
    ));
});

describe('a Session runs as a Child of its harness while Ready', () => {
  it('runs a Session Child only while its turn runs, and stops it when asked', () =>
    Effect.runPromise(running).then(({ create, cancel }) =>
      inCode(
        (opened) =>
          Effect.gen(function* () {
            yield* start(opened);
            expect(yield* runningOn(opened, 'claude')).toEqual(['S1']);
            yield* opened.code.stop({ session: 'S1' });
            yield* stateIs(opened, 'S1', 'cancelled');
            yield* opened.root.until(
              (code) =>
                code._tag === 'Open' &&
                code.children.harnesses.every(
                  (child) =>
                    child._tag !== 'Ready' ||
                    child.children.sessions.length === 0,
                ),
            );
            expect(yield* runningOn(opened, 'claude')).toEqual([]);
          }),
        { harnesses: driving(create, cancel) },
      ),
    ));

  it('ends a running turn once its harness is found signed out, and keeps why', () =>
    inCode(
      (opened) =>
        Effect.gen(function* () {
          yield* start(opened);
          expect(yield* runningOn(opened, 'claude')).toEqual(['S1']);
          yield* opened.knob('harnesses', 'SignOut', { harness: 'claude' });
          yield* opened.code.checkHarnesses();
          yield* stateIs(opened, 'S1', 'failed');
          expect(yield* runningOn(opened, 'claude')).toEqual([]);
          const error = yield* records.findLast(
            'S1',
            (row) => row.writer === 'code',
          );
          expect(JSON.parse(error!.record)).toEqual({
            type: 'error',
            message: expect.stringContaining('It is not signed in'),
          });
        }),
      { harnesses: driving(startedOnly) },
    ));

  it('starts no Session on an enabled harness that is no longer installed', () =>
    inCode(
      (opened) =>
        Effect.gen(function* () {
          const project = yield* ready(opened);
          yield* opened.knob('harnesses', 'Uninstall', { harness: 'claude' });
          yield* opened.code.checkHarnesses();
          const failed = yield* Effect.flip(startIn(opened, project));
          expect(failed).toMatchObject({
            _tag: 'HarnessFailed',
            why: expect.stringContaining('It is not installed'),
          });
          expect(yield* sessions.get('S1')).toBeNull();
        }),
      { harnesses: driving(instant) },
    ));
});
