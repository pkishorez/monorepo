import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Address } from '../contract/index.ts';

const State = Schema.Struct({
  history: Schema.Array(Schema.String),
  at: Schema.Int,
  moves: Schema.Int,
  opened: Schema.Int,
  held: Schema.Array(Schema.Int),
});

type State = typeof State.Type;

const addressNow = ({ history, at }: State) => history[at] ?? '/';

const moved = (state: State, by: number): State => {
  const at = state.at + by;
  return state.history[at] === undefined
    ? state
    : { ...state, at, moves: state.moves + 1 };
};

const shown = (state: State, trail: ReadonlyArray<string>): State => {
  const behind = state.history.slice(0, state.at + 1);
  const isBehind = trail.every((address, at) => address === behind[at]);
  return {
    ...state,
    history: isBehind ? state.history : trail,
    at: trail.length - 1,
  };
};

export const address = Fake.make({
  name: 'address',
  state: State,
  initial: { history: ['/'], at: 0, moves: 0, opened: 0, held: [] },
  controls: {
    OpenLink: Fake.control(
      State,
      Schema.Struct({ address: Schema.String }).annotate({
        title: 'Follows a link to Connect',
        description:
          'Follows a link to a place in Connect, before Connect is open.',
      }),
      ({ address }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          history: [address],
          at: 0,
        })),
    ),
    PressBack: Fake.control(
      State,
      Schema.Struct({}).annotate({
        title: 'Presses Back',
        description:
          'Presses the Back button of the phone or the browser: what was opened last hears it.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) =>
          now.held.length > 0
            ? { ...now, held: now.held.slice(0, -1) }
            : moved(now, -1),
        ),
    ),
    PressForward: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Presses the Forward button of the browser.',
      }),
      (_, state) => SubscriptionRef.update(state, (now) => moved(now, 1)),
    ),
  },
  layer: (state) =>
    Layer.succeed(Address)({
      now: Effect.map(SubscriptionRef.get(state), addressNow),
      moves: SubscriptionRef.changes(state).pipe(
        Stream.changesWith((was, now) => was.moves === now.moves),
        Stream.drop(1),
        Stream.map(addressNow),
      ),
      show: (trail) =>
        SubscriptionRef.update(state, (now) => shown(now, trail)),
      untilBack: Effect.acquireUseRelease(
        SubscriptionRef.modify(state, (now) => [
          now.opened,
          {
            ...now,
            history: now.history.slice(0, now.at + 1),
            opened: now.opened + 1,
            held: [...now.held, now.opened],
          },
        ]),
        (mine) => Fake.until(state, ({ held }) => !held.includes(mine)),
        (mine) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            held: now.held.filter((one) => one !== mine),
          })),
      ).pipe(Effect.asVoid),
    }),
});
