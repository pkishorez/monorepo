import {
  Effect,
  Fiber,
  Option,
  Schedule,
  Stream,
  SubscriptionRef,
} from 'effect';
import { describe, expect, it } from 'vitest';
import { connect } from '../../../../app.tsx';
import {
  KabukiSession,
  dialSessions,
  remoteKabukiSessionLayer,
} from '../../../../devtools.ts';
import { started } from '../../../../services/kabuki-session/tests/diary.ts';
import {
  devtools,
  firstWhere,
  freePort,
  namesOnceThere,
  run,
} from '../../../tests/serve.ts';

describe('the live Kabuki Sessions, and the calls passed to one', () => {
  it(
    'a page whose line drops is Reconnecting, and the same Session again once it dials back with its name',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const sessions = yield* dialSessions(`http://127.0.0.1:${port}`);
          const options = {
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
          };
          const one = yield* started;
          const stopOne = connect(options)(one.app);
          yield* namesOnceThere(sessions, 1);
          stopOne();
          const lost = yield* firstWhere(sessions.watch(), (list) =>
            list.some(({ status }) => status === 'Reconnecting'),
          );
          expect(lost).toMatchObject([
            {
              name: 'diary',
              status: 'Reconnecting',
              leftAt: expect.any(Number),
            },
          ]);
          const two = yield* started;
          const stopTwo = connect(options)(two.app);
          yield* Effect.addFinalizer(() => Effect.sync(stopTwo));
          const back = yield* firstWhere(sessions.watch(), (list) =>
            list.some(({ status }) => status === 'Connected'),
          );
          expect(back).toMatchObject([
            { name: 'diary', status: 'Connected', leftAt: null },
          ]);
        }),
      ),
    20_000,
  );

  it(
    'a call to a Session that is Reconnecting waits for it to come back',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const origin = `http://127.0.0.1:${port}`;
          const sessions = yield* dialSessions(origin);
          const options = {
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
          };
          const one = yield* started;
          const stopOne = connect(options)(one.app);
          yield* namesOnceThere(sessions, 1);
          const heard = yield* Effect.gen(function* () {
            const session = yield* KabukiSession;
            const tree = session.outline().pipe(Stream.runHead);
            yield* tree;
            stopOne();
            yield* firstWhere(sessions.watch(), (list) =>
              list.some(({ status }) => status === 'Reconnecting'),
            );
            const asked = yield* Effect.forkChild(tree);
            yield* Effect.sleep('300 millis');
            const two = yield* started;
            const stopTwo = connect(options)(two.app);
            yield* Effect.addFinalizer(() => Effect.sync(stopTwo));
            return yield* Fiber.join(asked);
          }).pipe(Effect.provide(remoteKabukiSessionLayer(origin, 'diary')));
          expect(Option.getOrThrow(heard).address).toBe('Diary');
        }),
      ),
    20_000,
  );

  it(
    'a panel listening when the app leaves hears it again once it is back',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const origin = `http://127.0.0.1:${port}`;
          const sessions = yield* dialSessions(origin);
          const options = {
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
          };
          const one = yield* started;
          const stopOne = connect(options)(one.app);
          yield* namesOnceThere(sessions, 1);
          yield* Effect.gen(function* () {
            const session = yield* KabukiSession;
            const heard = yield* SubscriptionRef.make(0);
            yield* session.outline().pipe(
              Stream.runForEach(() =>
                SubscriptionRef.update(heard, (n) => n + 1),
              ),
              Effect.retry(Schedule.spaced('200 millis')),
              Effect.forkChild,
            );
            yield* firstWhere(SubscriptionRef.changes(heard), (n) => n > 0);
            stopOne();
            yield* firstWhere(sessions.watch(), (list) =>
              list.some(({ status }) => status === 'Reconnecting'),
            );
            const before = yield* SubscriptionRef.get(heard);
            const two = yield* started;
            const stopTwo = connect(options)(two.app);
            yield* Effect.addFinalizer(() => Effect.sync(stopTwo));
            yield* firstWhere(
              SubscriptionRef.changes(heard),
              (n) => n > before,
            );
          }).pipe(Effect.provide(remoteKabukiSessionLayer(origin, 'diary')));
        }),
      ),
    20_000,
  );
});
