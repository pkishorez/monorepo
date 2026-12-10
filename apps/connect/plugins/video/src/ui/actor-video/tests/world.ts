import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { Computer, Transport, Transports } from '@kestack/connect-plugin/ui';
import { Fake } from '@kestack/kabuki/fake';
import { VideoPlugin } from '../../../plugin.ts';
import { videoServer } from '../../../server/index.ts';
import { videosTable } from '../../../tables.ts';
import { fakeTools, tools } from '../../../tests/fakes.ts';
import { Address } from '../../services/address/contract/index.ts';
import { fakeAddress } from '../../services/address/fake/index.ts';
import { Offline } from '../../services/offline/contract/index.ts';
import { Copy } from '../logic/shared/shape.ts';
import { fakeOffline } from '../../services/offline/fake/index.ts';

const Computers = Schema.Array(Computer);

export const COMPUTERS: typeof Computers.Type = [
  { id: 'ada', name: 'Ada-MacBook', online: true },
  { id: 'studio', name: 'Studio', online: true },
  { id: 'nas', name: 'Basement NAS', online: false },
];

const stored = {
  list: 'videos',
  channel: 'Ada’s channel',
  duration: 1312,
  thumbnail: null,
  error: null,
  size: 48_000_000,
};

const SEEDS = [
  {
    ...stored,
    id: 'talk',
    url: 'https://vimeo.com/76979871',
    title: 'A talk worth watching',
    state: 'ready' as const,
    progress: 1,
    file: 'videos/talk/video.mp4',
    savedAt: 2,
    readyAt: 3,
  },
  {
    ...stored,
    id: 'trip',
    url: 'https://vimeo.com/11',
    title: 'The trip',
    state: 'failed' as const,
    progress: 0,
    error: 'Video unavailable',
    file: null,
    size: null,
    savedAt: 1,
    readyAt: null,
  },
];

export const serverOn = (computer: string) =>
  ServerPlugin.test(
    VideoPlugin,
    videoServer(
      Layer.merge(
        fakeTools(tools()),
        computer === 'ada'
          ? Layer.effectDiscard(
              Effect.forEach(SEEDS, (seed) =>
                Effect.orDie(videosTable.videos.insert(seed)),
              ),
            )
          : Layer.empty,
      ),
    ),
    { computer },
  ).pipe(Effect.orDie);

const edited =
  (
    state: SubscriptionRef.SubscriptionRef<typeof Computers.Type>,
    computer: string,
  ) =>
  (edit: (computers: typeof Computers.Type) => typeof Computers.Type) =>
    Effect.flatMap(SubscriptionRef.get(state), (now) =>
      now.some(({ id }) => id === computer)
        ? SubscriptionRef.set(state, edit(now))
        : Effect.fail(`no Computer ${computer}`),
    );

const Named = Schema.Struct({ computer: Schema.String });

export const computers = Fake.make({
  name: 'computers',
  state: Computers,
  initial: COMPUTERS,
  controls: {
    PluginTurnedOff: Fake.control(Computers, Named, ({ computer }, state) =>
      edited(state, computer)((now) => now.filter(({ id }) => id !== computer)),
    ),
    ComputerGoesAway: Fake.control(Computers, Named, ({ computer }, state) =>
      edited(
        state,
        computer,
      )((now) =>
        now.map((each) =>
          each.id === computer ? { ...each, online: false } : each,
        ),
      ),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const protocols = new Map<string, Layer.Layer<never>>();
        for (const { id } of COMPUTERS)
          protocols.set(
            id,
            (yield* serverOn(id)).protocol as Layer.Layer<never>,
          );
        return Transports.fake({
          computers: state,
          protocol: (computer) =>
            (protocols.get(computer) ??
              Layer.effectContext(Effect.die(computer))) as never,
        });
      }),
    ) as Layer.Layer<Transport>,
});

const Copies = Schema.Array(Copy);

export const device = Fake.make({
  name: 'device',
  state: Copies,
  initial: [],
  controls: {},
  layer: (state) => fakeOffline(state) as Layer.Layer<Offline>,
});

const Asked = Schema.NullOr(Schema.String);

export const address = Fake.make({
  name: 'address',
  state: Asked,
  initial: null,
  controls: {
    OpenedWithLink: Fake.control(
      Asked,
      Schema.Struct({ url: Schema.String }),
      ({ url }, state) => SubscriptionRef.set(state, url),
    ),
  },
  layer: (state) => fakeAddress(state) as Layer.Layer<Address>,
});
