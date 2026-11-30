import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Fake } from '@kestack/kabuki/fake';

const FakeComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  docker: Schema.Boolean,
  off: Schema.optionalKey(Schema.Boolean),
});
export type FakeComputer = typeof FakeComputer.Type;

const ComputersState = Schema.Struct({ computers: Schema.Array(FakeComputer) });

export class FakeComputers extends Context.Service<
  FakeComputers,
  { readonly changes: Stream.Stream<ReadonlyArray<FakeComputer>> }
>()('Connect/fake/Computers') {}

const FAKE_DOMAIN = 'kestack.test';
const DEFAULT_NAME = 'Ada-MacBook';

const emailOf = (given: string) => {
  const trimmed = given.trim();
  if (trimmed === '') return `you@${FAKE_DOMAIN}`;
  return trimmed.includes('@') ? trimmed : `${trimmed}@${FAKE_DOMAIN}`;
};

const idOf = (name: string) =>
  `fake-${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`.slice(0, 64);

const switched = (
  state: SubscriptionRef.SubscriptionRef<typeof ComputersState.Type>,
  name: string,
  off: boolean,
) =>
  SubscriptionRef.modifyEffect(state, (now) =>
    now.computers.some((each) => each.name === name.trim())
      ? Effect.succeed([
          undefined,
          {
            computers: now.computers.map((each) =>
              each.name === name.trim() ? { ...each, off } : each,
            ),
          },
        ] as const)
      : Effect.fail(`No computer named ${name}`),
  );

export const computers = Fake.make({
  name: 'computers',
  state: ComputersState,
  initial: {
    computers: [
      {
        id: idOf(DEFAULT_NAME),
        name: DEFAULT_NAME,
        email: emailOf(''),
        docker: true,
      },
      {
        id: idOf('studio-mini'),
        name: 'studio-mini',
        email: emailOf(''),
        docker: false,
      },
    ],
  },
  controls: {
    AddComputer: Fake.control(
      ComputersState,
      Schema.Struct({
        name: Schema.String,
        email: Schema.String,
        withoutDocker: Schema.Boolean,
      }).annotate({
        description:
          'Sets up ke-connect on a new computer named name (blank for Ada-MacBook), signed in as email at kestack.test (blank for you@, as Sign in as… signs in). It has a few Instances: todos default and work (on Docker), bot default, and todos old (stopped). withoutDocker leaves Docker off it, so its Docker Instance is Failed.',
      }),
      ({ name, email, withoutDocker }, state) =>
        SubscriptionRef.modifyEffect(state, (now) => {
          const named = name.trim() === '' ? DEFAULT_NAME : name.trim();
          const id = idOf(named);
          if (id === 'fake-')
            return Effect.fail(`"${name}" has no letters or digits to name it`);
          if (now.computers.some((each) => each.id === id))
            return Effect.fail(`There is already a computer named ${named}`);
          return Effect.succeed([
            undefined,
            {
              computers: [
                ...now.computers,
                {
                  id,
                  name: named,
                  email: emailOf(email),
                  docker: !withoutDocker,
                },
              ],
            },
          ] as const);
        }),
    ),
    SwitchOff: Fake.control(
      ComputersState,
      Schema.Struct({ name: Schema.String }).annotate({
        description:
          'Switches a computer off for now: its ke-connect stops reporting, so after 45 seconds the App shows it offline. SwitchOn brings it back.',
      }),
      ({ name }, state) => switched(state, name, true),
    ),
    SwitchOn: Fake.control(
      ComputersState,
      Schema.Struct({ name: Schema.String }).annotate({
        description:
          'Switches a computer that SwitchOff switched off back on: it reports again and runs its Instances.',
      }),
      ({ name }, state) => switched(state, name, false),
    ),
    RemoveComputer: Fake.control(
      ComputersState,
      Schema.Struct({ name: Schema.String }).annotate({
        description:
          'Takes a computer away, as if it was switched off for good: its ke-connect stops reporting.',
      }),
      ({ name }, state) =>
        SubscriptionRef.modifyEffect(state, (now) => {
          const kept = now.computers.filter(
            (each) => each.name !== name.trim(),
          );
          return kept.length === now.computers.length
            ? Effect.fail(`No computer named ${name}`)
            : Effect.succeed([undefined, { computers: kept }] as const);
        }),
    ),
  },
  layer: (state) =>
    Layer.succeed(FakeComputers, {
      changes: Stream.map(
        SubscriptionRef.changes(state),
        (now) => now.computers,
      ),
    }),
});
