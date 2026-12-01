import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf, type Origins } from '@kestack/connect/plugin/ui';
import type { Video } from '@kestack/connect-plugin-video/api';
import {
  assetOf,
  type Block,
  blockOf,
  currentStepOf,
  clock,
  type Instance,
  type OneVideo,
  overallOf,
  percentOf,
  shorterOf,
  STEP_LABELS,
  type Tone,
} from '../../../../logic/shared/index.ts';
import type { VideoListShape } from './shape.ts';

type Data = InstanceOf<typeof VideoListShape>;

type Listed = Video & { readonly key: string };

const rowsOf = <R>(result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<R> | null;
}) => (result._tag === 'Pending' ? [] : (result.value ?? []));

export const keysOf = ({ props }: Pick<Data, 'props'>) => ({
  keys: props.instances.map(keyOf),
});

export const setupKeysOf = ({ props }: Pick<Data, 'props'>) =>
  props.instances.map(keyOf);

export const isAdding = ({ model }: Pick<Data, 'model'>) => model.adding;

const instanceAt = (data: Data, key: string) =>
  data.props.instances.find((each) => keyOf(each) === key) ?? null;

export const isReady = (data: Data, key: string) =>
  rowsOf(data.data.setups.value).some(
    (row) =>
      row.key === key && row.id === 'ready' && row.status._tag === 'Done',
  );

export const reasonFor = (data: Data, instance: Instance) => {
  const key = keyOf(instance);
  switch (blockOf(data.props.online, instance)) {
    case 'Offline':
      return 'You’re offline. You can add videos once you’re back.';
    case 'Away':
      return `You can add videos once ${instance.computerName} is back.`;
    case 'NotRunning':
      return `Video isn’t running on ${instance.computerName}.`;
    case null:
      return isReady(data, key)
        ? null
        : `Video is still setting up on ${instance.computerName}.`;
  }
};

export const eligibleOf = (data: Data) =>
  data.props.instances.map((instance) => ({
    key: keyOf(instance),
    computerName: instance.computerName,
    name: instance.name,
    reason: reasonFor(data, instance),
  }));

export const canAdd = (data: Data) =>
  eligibleOf(data).some(({ reason }) => reason === null);

export const dockReasonOf = (data: Data) => {
  const choices = eligibleOf(data);
  if (choices.length === 0 || choices.some(({ reason }) => reason === null))
    return null;
  return choices[0]?.reason ?? null;
};

export const videosOf = (data: Data) =>
  rowsOf(data.data.videos.value).toSorted((a, b) => b.createdAt - a.createdAt);

export const isListing = ({ data }: Pick<Data, 'data'>) =>
  data.videos.value._tag === 'Pending';

export const checkedAtOf = ({ data }: Pick<Data, 'data'>) => {
  const result = data.videos.value;
  return result._tag === 'Success' ? result.at : null;
};

export const refreshFailedOf = ({
  data,
  props,
}: Pick<Data, 'data' | 'props'>) =>
  props.online &&
  props.instances.length > 0 &&
  data.videos.value._tag === 'Failure';

export type Row = {
  readonly key: string;
  readonly id: string;
  readonly title: string | null;
  readonly state: Video['state'];
  readonly line: string;
  readonly tone: Tone | null;
  readonly overall: number | null;
  readonly current: boolean;
  readonly thumbnail: string | null;
};

const doneLineOf = (video: Video) =>
  [
    video.result === null ? null : clock(video.result.duration),
    shorterOf(video),
  ]
    .filter((part) => part !== null)
    .join(' · ') || 'Done';

const QUEUED: Readonly<Record<string, string>> = {
  setup: 'Waiting for setup',
  lane: 'Waiting for another video',
};

const lineOf = (video: Video) => {
  switch (video.state) {
    case 'done':
      return doneLineOf(video);
    case 'running':
      return STEP_LABELS[currentStepOf(video).step];
    case 'queued':
      return QUEUED[video.waiting ?? ''] ?? 'Waiting to start';
    case 'stopped':
      return 'Stopped at';
    case 'failed':
      return `Failed while ${STEP_LABELS[video.error?.step ?? currentStepOf(video).step].toLowerCase()}`;
  }
};

export const rowLineOf = (row: Row, overall: number | null) => {
  if (overall === null) return row.line;
  switch (row.state) {
    case 'running':
      return `${row.line} · ${percentOf(overall)}`;
    case 'stopped':
      return `${row.line} ${percentOf(overall)}`;
    default:
      return row.line;
  }
};

const TONE: Readonly<Record<Video['state'], Tone | null>> = {
  done: null,
  running: 'busy',
  queued: 'idle',
  stopped: 'idle',
  failed: 'failed',
};

const isCurrent = (current: OneVideo | null, video: Listed) =>
  current !== null && current.key === video.key && current.id === video.id;

export const rowOf = (
  origins: Origins,
  video: Listed,
  current: OneVideo | null = null,
): Row => ({
  key: video.key,
  id: video.id,
  title: video.title,
  state: video.state,
  line: lineOf(video),
  tone: TONE[video.state],
  overall:
    video.state === 'running' || video.state === 'stopped'
      ? overallOf(video)
      : null,
  current: isCurrent(current, video),
  thumbnail: assetOf(origins, video.assets.thumbnail),
});

export type Offline = { readonly at: number | null };

const offlineOf = (
  data: Data,
  instances: ReadonlyArray<Instance>,
): Offline | null => {
  if (instances.some((each) => each.reachable)) return null;
  return { at: data.props.online ? checkedAtOf(data) : data.props.savedAt };
};

export type Part = {
  readonly key: string;
  readonly name: string;
  readonly computer: string;
  readonly block: Block | null;
  readonly instance: Instance;
  readonly videos: ReadonlyArray<Row>;
};

export type Section = {
  readonly computer: string;
  readonly computerName: string;
  readonly offline: Offline | null;
  readonly away: boolean;
  readonly instances: ReadonlyArray<Part>;
};

export const sectionsOf = (
  data: Data,
  current: OneVideo | null = null,
): ReadonlyArray<Section> => {
  const { instances, online, origins } = data.props;
  const videos = videosOf(data);
  const computers = new Map<string, Array<Instance>>();
  for (const instance of instances)
    computers.set(instance.computer, [
      ...(computers.get(instance.computer) ?? []),
      instance,
    ]);
  return [...computers.values()].map((group) => {
    const first = group[0]!;
    const parts = group.map((instance): Part => ({
      key: keyOf(instance),
      name: instance.name,
      computer: instance.computer,
      block: blockOf(online, instance),
      instance,
      videos: videos
        .filter((video) => video.key === keyOf(instance))
        .map((video) => rowOf(origins, video, current)),
    }));
    return {
      computer: first.computer,
      computerName: first.computerName,
      offline: offlineOf(data, group),
      away: online && parts.some(({ block }) => block === 'Away'),
      instances: parts,
    };
  });
};

export const isEmpty = (data: Data) =>
  data.props.heard &&
  data.props.instances.length > 0 &&
  !isListing(data) &&
  videosOf(data).length === 0 &&
  data.props.instances.some(
    (each) => blockOf(data.props.online, each) !== 'NotRunning',
  );

export const setupPropsOf = (data: Data, key: string) => {
  const instance = instanceAt(data, key);
  return {
    computerName: instance?.computerName ?? '',
    name: instance?.name ?? '',
    block: blockOf(data.props.online, instance),
  };
};

export const newVideoPropsOf = (data: Data) => ({
  choices: eligibleOf(data),
  online: data.props.online,
});
