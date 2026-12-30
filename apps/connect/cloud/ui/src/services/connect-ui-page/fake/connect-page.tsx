import { createRoot } from 'react-dom/client';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { RpcClient } from 'effect/rpc';
import { CloudUiForConnectUi } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { Fake } from '@kestack/kabuki/fake';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { ConnectUiBroken, ConnectUiPage } from '../contract/index.ts';
import { PretendConnect } from './pretend-connect.tsx';

const State = Schema.Struct({
  starts: Schema.Literals(['AtOnce', 'Never', 'Broken']),
  isOlder: Schema.Boolean,
  shows: Schema.Literals(['Nothing', 'Starting', 'Open', 'Broken']),
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

const broken = (message: string) =>
  Effect.fail(new ConnectUiBroken({ message }));

const drawn = (into: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() => createRoot(into, { identifierPrefix: 'connect-' })),
    (root) => Effect.sync(() => root.unmount()),
  );

export const connectPage = Fake.make({
  name: 'connect',
  state: State,
  initial: { starts: 'AtOnce', isOlder: false, shows: 'Nothing' },
  controls: {
    HoldStart: change(
      { starts: 'Never' },
      'Keeps Connect starting: it never says it is ready.',
    ),
    LetStart: change(
      { starts: 'AtOnce' },
      'Lets Connect start, and say it is ready.',
    ),
    BreakStart: change(
      { starts: 'Broken' },
      'Makes Connect break as it starts.',
    ),
    BeOlder: change(
      { isOlder: true },
      'Makes the Connect shown an older one, which says it is ready by what it draws.',
    ),
    Break: Fake.control(
      State,
      Schema.Struct({}).annotate({ description: 'Breaks the Connect shown.' }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          now.shows === 'Open'
            ? Effect.succeed({ ...now, shows: 'Broken' as const })
            : Effect.fail('Connect is not open'),
        ),
    ),
  },
  layer: (state) => {
    const shows = (now: State['shows']) =>
      SubscriptionRef.update(state, (was) => ({ ...was, shows: now }));
    return Layer.succeed(ConnectUiPage)({
      show: (_, port, into) =>
        Effect.gen(function* () {
          yield* Effect.acquireRelease(shows('Starting'), () =>
            shows('Nothing'),
          );
          const { starts, isOlder } = yield* SubscriptionRef.get(state);
          if (starts === 'Broken')
            return yield* broken('The pretend Connect was told to break');
          const context = yield* Layer.build(client(CloudUiForConnectUi, port));
          const cloudUi = yield* RpcClient.make(CloudUiForConnectUi).pipe(
            Effect.provideContext(context),
          );
          const root = yield* drawn(into);
          const draw = (isBusy: boolean) =>
            Effect.sync(() =>
              root.render(
                <div
                  className="h-full"
                  aria-busy={isOlder ? isBusy : undefined}
                >
                  <PretendConnect cloudUi={cloudUi} />
                </div>,
              ),
            );
          yield* draw(true);
          const opens = Effect.gen(function* () {
            yield* cloudUi['Release.Get']();
            yield* Fake.until(state, (now) => now.starts === 'AtOnce');
            yield* shows('Open');
            yield* isOlder ? draw(false) : cloudUi['Screen.Ready']();
          });
          yield* Effect.forkScoped(Effect.ignore(opens));
          return {
            broken: Fake.until(state, (now) => now.shows === 'Broken').pipe(
              Effect.andThen(broken('The pretend Connect was told to break')),
            ),
          };
        }),
    });
  },
});
