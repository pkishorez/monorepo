import { resolveAsset, type PluginStatus } from '@kestack/connect/plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { ReadResult } from '@kestack/std-toolkit/replica';
import {
  STEPS,
  type Step,
  type Video,
} from '@kestack/connect-plugin-video/api';
import {
  type Block,
  type Instance,
  keyOf,
  type Origins,
  PREFS_DEFAULT,
  type Prefs,
  type VideoShape,
} from './shape.ts';

type Data = InstanceOf<typeof VideoShape>;

export type Tone = 'ready' | 'busy' | 'failed' | 'idle';

export type Mark =
  | 'pending'
  | 'waiting'
  | 'running'
  | 'done'
  | 'warning'
  | 'failed';

export const LIST = 'list';

export const droppedKeys = (
  saved: ReadonlyArray<string>,
  live: ReadonlyArray<{ readonly computer: string; readonly name: string }>,
) => {
  const kept = new Set(live.map(keyOf));
  return saved.filter((key) => !kept.has(key));
};

export const instanceOf = (instances: ReadonlyArray<Instance>, key: string) =>
  instances.find((each) => keyOf(each) === key) ?? null;

export const blockOf = (
  online: boolean,
  instance: Instance | null,
): Block | null => {
  if (!online) return 'Offline';
  if (instance === null || instance.status?._tag !== 'Ready')
    return 'NotRunning';
  if (!instance.reachable) return 'Away';
  return null;
};

export const statusLineOf = (status: PluginStatus | null) => {
  if (status === null) return 'No report yet';
  switch (status._tag) {
    case 'Preparing':
      return 'Preparing';
    case 'Starting':
      return status.line === null ? 'Starting' : `Starting: ${status.line}`;
    case 'Ready':
      return 'Ready';
    case 'Failed':
      return `Failed: ${status.why}`;
    case 'Stopped':
      return 'Stopped';
  }
};

export const toneOf = (instance: Instance): Tone => {
  switch (instance.status?._tag) {
    case 'Ready':
      return 'ready';
    case 'Preparing':
    case 'Starting':
      return 'busy';
    case 'Failed':
      return 'failed';
    default:
      return 'idle';
  }
};

export const isStale = (online: boolean, instance: Instance) =>
  !online || (instance.status?._tag === 'Ready' && !instance.reachable);

export const assetOf = (origins: Origins, ref: string | null) =>
  ref === null ? null : resolveAsset(origins, ref);

export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = String(whole % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

export const span = (seconds: number) =>
  seconds < 10
    ? `${seconds.toFixed(1)} s`
    : seconds < 60
      ? `${Math.round(seconds)} s`
      : clock(seconds);

export const percentOf = (progress: number) =>
  `${Math.round(Math.min(Math.max(progress, 0), 1) * 100)}%`;

export const STEP_LABELS: Readonly<Record<Step, string>> = {
  info: 'Getting the video',
  download: 'Downloading',
  audio: 'Reading the audio',
  transcribe: 'Transcribing',
  'clean-up': 'Choosing the cuts',
  render: 'Rendering',
  transcripts: 'Writing transcripts',
  summary: 'Summarizing',
};

export const currentStepOf = (video: Video) => {
  const at = video.steps.findIndex(
    ({ state }) => state === 'running' || state === 'failed',
  );
  const next = video.steps.findIndex(({ state }) => state !== 'done');
  const index =
    at >= 0
      ? at
      : video.error !== null
        ? Math.max(STEPS.indexOf(video.error.step), 0)
        : next >= 0
          ? next
          : video.steps.length - 1;
  const step = video.steps[index];
  return {
    step: step?.step ?? STEPS[0],
    state: step?.state ?? 'pending',
    progress: step?.progress ?? null,
    place: index + 1,
    of: STEPS.length,
  };
};

export const shorterOf = (video: Video) =>
  video.result === null || video.duration === null || video.duration === 0
    ? null
    : `${Math.round((1 - video.result.duration / video.duration) * 100)}% shorter`;

const WEIGHTS: Readonly<Record<Step, number>> = {
  info: 2,
  download: 20,
  audio: 5,
  transcribe: 35,
  'clean-up': 15,
  render: 15,
  transcripts: 3,
  summary: 5,
};

export const overallOf = (video: Video) => {
  const sum = video.steps.reduce((total, { step, state, progress }) => {
    const part =
      state === 'done'
        ? 1
        : state === 'running'
          ? Math.min(Math.max(progress ?? 0, 0), 1)
          : 0;
    return total + WEIGHTS[step] * part;
  }, 0);
  return Math.min(sum / 100, 1);
};

export const prefsOf = (result: ReadResult<Prefs>): Prefs => {
  if (result._tag === 'Pending') return PREFS_DEFAULT;
  return result.value?.[0] ?? PREFS_DEFAULT;
};

export const listPropsOf = ({ model, props, state }: Data) => ({
  current: state._tag === 'Watching' ? { key: state.key, id: state.id } : null,
  instances: model.instances,
  origins: model.origins,
  savedAt: model.savedAt,
  heard: model.heard,
  online: model.online,
  pick: props.pick,
});

export const screenKeyOf = (data: Pick<Data, 'state'>) =>
  data.state._tag === 'Watching' ? `${data.state.key}/${data.state.id}` : LIST;

export const screenPropsOf = ({
  model,
  state,
}: InstanceOf<typeof VideoShape, 'Watching'>) => {
  const instance = instanceOf(model.instances, state.key);
  return {
    computerName: instance?.computerName ?? 'its Computer',
    name: instance?.name ?? state.key.slice(state.key.lastIndexOf('/') + 1),
    block: blockOf(model.online, instance),
    status: instance?.status ?? null,
    origins: model.origins,
    online: model.online,
    savedAt: model.savedAt,
  };
};
