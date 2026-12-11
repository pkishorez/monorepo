import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { type BotStored, botTable } from '../../../tables.ts';
import { fakeHarness, STATUS } from '../../services/harness/fake/index.ts';
import { counted } from '../../services/ids/fake/index.ts';
import {
  CLOUD,
  Cloud,
  fakeUpstream,
  storeOf,
} from '../../services/upstream/fake/index.ts';

const Disk = Schema.Literals(['fine', 'slow', 'broken']);

const World = Schema.Struct({
  disk: Disk,
  claude: Schema.Literals(['ready', 'signedOut']),
  held: Schema.Boolean,
  cloud: Cloud,
});

type World = typeof World.Type;

type State = SubscriptionRef.SubscriptionRef<World>;

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const bot = (
  id: string,
  name: string,
  instructions: string,
  model: string,
): BotStored => ({
  id,
  name,
  instructions,
  harness: 'claude',
  model,
  apps: [
    { plugin: 'video', computers: ['mini'], ask: true },
    { plugin: 'todos', computers: ['mini'], ask: true },
  ],
  web: { search: false, fetch: false },
  schedule: { days: EVERY_DAY, time: '00:00' },
  ranFor: 0,
  createdAt: 0,
});

const DIGEST = bot(
  'digest',
  'Morning digest',
  'List my videos and to-dos.',
  'haiku',
);

const TIDY = bot(
  'tidy',
  'Tidy videos',
  'Remove the video “Cats being cats”.',
  'sonnet',
);

const set = (state: State, change: (now: World) => World) =>
  Effect.asVoid(SubscriptionRef.update(state, change));

const diskOf = (state: State) =>
  Effect.gen(function* () {
    const memory = Memory.bind(botTable).layer;
    const inner = yield* Effect.provide(
      Effect.service(StdTableService(botTable.meta.logicalName)),
      memory,
    );
    yield* Effect.provide(
      Effect.forEach([DIGEST, TIDY], (each) =>
        botTable.entities.bots.insert(each),
      ),
      Layer.succeed(StdTableService(botTable.meta.logicalName), inner),
    ).pipe(Effect.orDie);
    const ready = Effect.gen(function* () {
      const disk = yield* Stream.runHead(
        Stream.filter(
          Stream.map(SubscriptionRef.changes(state), (now) => now.disk),
          (now) => now !== 'slow',
        ),
      );
      if (disk._tag === 'Some' && disk.value === 'broken')
        return yield* Effect.die(new Error('The disk can’t be read.'));
    });
    const guarded =
      <A extends ReadonlyArray<unknown>, B, E>(
        call: (...args: A) => Effect.Effect<B, E>,
      ) =>
      (...args: A) =>
        Effect.andThen(ready, call(...args));
    const { contract } = inner;
    return Layer.succeed(StdTableService(botTable.meta.logicalName), {
      ...inner,
      contract: {
        getItem: guarded(contract.getItem),
        queryItems: guarded(contract.queryItems),
        scanItems: guarded(contract.scanItems),
        writeItem: guarded(contract.writeItem),
        transactWriteItems: guarded(contract.transactWriteItems),
        hardDeleteItem: guarded(contract.hardDeleteItem),
        hardDeleteEntityItems: guarded(contract.hardDeleteEntityItems),
        hardDeleteAllItems: guarded(contract.hardDeleteAllItems),
      },
    });
  });

const cloudOf = (state: SubscriptionRef.SubscriptionRef<World>) =>
  storeOf(
    state,
    (world) => world.cloud,
    (world, cloud) => ({ ...world, cloud }),
  );

const statusOf = (state: State) =>
  Effect.map(SubscriptionRef.get(state), (now) =>
    now.claude === 'ready'
      ? STATUS
      : {
          ...STATUS,
          state: 'signedOut' as const,
          account: null,
          problem: 'Open Terminal and run claude to sign in.',
        },
  );

export const computer = Fake.make({
  name: 'computer',
  state: World,
  initial: { disk: 'fine', claude: 'ready', held: false, cloud: CLOUD },
  controls: {
    DiskSlowsDown: Fake.control(
      World,
      Schema.Struct({ slow: Schema.Boolean }).annotate({
        description:
          'Bot’s table answers only once slow is false again, as a busy disk does.',
      }),
      ({ slow }, state) =>
        set(state, (now) => ({ ...now, disk: slow ? 'slow' : 'fine' })),
    ),
    DiskBreaks: Fake.control(
      World,
      Schema.Struct({}).annotate({
        description:
          'Bot’s table can’t be read any more, as when its file is damaged.',
      }),
      (_, state) => set(state, (now) => ({ ...now, disk: 'broken' })),
    ),
    ClaudeSignsOut: Fake.control(
      World,
      Schema.Struct({}).annotate({
        description:
          'Claude Code on this Computer is signed out, so runs can’t start.',
      }),
      (_, state) => set(state, (now) => ({ ...now, claude: 'signedOut' })),
    ),
    ClaudeSlowsDown: Fake.control(
      World,
      Schema.Struct({ slow: Schema.Boolean }).annotate({
        description:
          'Claude takes its time to finish each run while slow is true, so a run stays Running.',
      }),
      ({ slow }, state) => set(state, (now) => ({ ...now, held: slow })),
    ),
    CloudGoesAway: Fake.control(
      World,
      Schema.Struct({}).annotate({
        description:
          'Connect’s Cloud can’t be reached, so bots can’t list or use apps.',
      }),
      (_, state) =>
        set(state, (now) => ({ ...now, cloud: { ...now.cloud, away: true } })),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const disk = yield* diskOf(state);
        const cloud = cloudOf(state);
        return Layer.mergeAll(
          disk,
          fakeHarness(
            statusOf(state),
            SubscriptionRef.changes(state).pipe(Stream.map(({ held }) => held)),
          ),
          fakeUpstream(cloud),
          counted,
        );
      }),
    ),
});
