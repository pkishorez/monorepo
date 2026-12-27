import { Schema } from 'effect';
import { Fake, Scene } from '@kestack/kabuki/fake';

const HOST = 'cloud.test';

export const CLOUD = `http://${HOST}`;

const Builds = Schema.Struct({
  connect: Schema.Int,
  isConnectBroken: Schema.Boolean,
  todos: Schema.Int,
  notes: Schema.Int,
});

const Published = Schema.Struct({ releases: Schema.Array(Builds) });

const Net = Schema.Struct({
  cut: Schema.Array(Schema.String),
  held: Schema.Array(Schema.String),
});

const Nothing = (description: string) =>
  Schema.Struct({}).annotate({ description });

const publishes = (control: string, description: string) =>
  Fake.steps(Nothing(description), () => [
    Scene.control('published', control, {}),
  ]);

const line = (control: string, description: string) =>
  Fake.steps(Nothing(description), () => [
    Scene.control('net', control, { host: HOST }),
  ]);

export const cloud = Fake.group({
  name: 'Cloud',
  state: Schema.Struct({
    isReachable: Schema.Boolean,
    isSlow: Schema.Boolean,
    offers: Schema.NullOr(Builds),
  }),
  now: (fakes) => {
    const { cut, held } = Schema.decodeUnknownSync(Net)(fakes['net']);
    const { releases } = Schema.decodeUnknownSync(Published)(
      fakes['published'],
    );
    return {
      isReachable: !cut.includes(HOST),
      isSlow: held.includes(HOST),
      offers: releases.at(-1) ?? null,
    };
  },
  controls: {
    PublishTodos: publishes('PublishTodos', 'Publishes Todos, built again.'),
    PublishNotes: publishes('PublishNotes', 'Publishes Notes, built again.'),
    PublishConnect: publishes(
      'PublishConnect',
      'Publishes Connect, built again.',
    ),
    PublishBrokenConnect: publishes(
      'PublishBrokenConnect',
      'Publishes a Connect whose screens cannot open.',
    ),
    GoAway: line('Cut', 'Makes Cloud unreachable, for everyone.'),
    ComeBack: line('Restore', 'Makes Cloud reachable again.'),
    SlowDown: line(
      'HoldAnswers',
      'Keeps everything asked of Cloud waiting, until it speeds up.',
    ),
    SpeedUp: line('LetAnswersGo', 'Lets Cloud answer at once again.'),
  },
});
