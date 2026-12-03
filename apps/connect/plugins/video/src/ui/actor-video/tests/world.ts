import { Effect } from 'effect';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import type { UiComputer } from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import {
  found,
  type Handle,
  handle,
  mount,
} from '@kestack/connect-plugin/testing';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { fakeServer } from '../../../server/fake.ts';
import { Video, VideoDevice, VideoReplica, VideoShape } from '../index.ts';

const video = {
  name: 'video',
  page: VideoShape,
  live: Video,
  replicas: [VideoReplica, VideoDevice],
};

export const KEY = 'ada/default';

export const ADA: UiComputer = {
  id: 'ada',
  name: 'Ada-MacBook',
  reachable: true,
  instances: [{ name: 'default', status: { _tag: 'Ready' }, reachable: true }],
};

let database = 0;

export const mountVideo = (server: unknown = fakeServer) =>
  Effect.gen(function* () {
    database += 1;
    const protocol = yield* inTab(server as AnyPluginServer, {
      database: `video-ui-test-${database}`,
      table: (source) => Memory.bind(source).layer,
    }).pipe(Effect.orDie);
    return yield* mount(video, {
      computers: [ADA],
      protocol: () => protocol,
      layer: MemoryStore.make(),
    });
  });

export type Mounted = Effect.Success<ReturnType<typeof mountVideo>>;

export const rowsOf = <R>(result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<R> | null;
}) => (result._tag === 'Pending' ? [] : (result.value ?? []));

export const idsOf = (result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<{ readonly id: string }> | null;
}) => rowsOf(result).map((row) => row.id);

export const listOf = (mounted: Mounted) =>
  handle(() => mounted.page()?.children.list);

export const screenOf = (mounted: Mounted) =>
  handle(() => mounted.page()?.children.Video?.children.screen);

export const screenAt = (mounted: Mounted, id: string) =>
  found(() => {
    const screen = mounted.page()?.children.Video?.children.screen as
      | Handle
      | undefined;
    return screen?.model.id === id ? screen : null;
  });

export const listed = (mounted: Mounted) =>
  Effect.gen(function* () {
    mounted.go();
    return yield* listOf(mounted);
  });

export const opened = (mounted: Mounted, id: string) =>
  Effect.gen(function* () {
    mounted.go({ _tag: 'Video', computer: 'ada', name: 'default', id });
    const screen = yield* screenAt(mounted, id);
    yield* screen.until(
      ({ data }: any) => rowsOf(data.video.value).length === 1,
    );
    return screen;
  });
