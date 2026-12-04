import type { InstanceOf } from '@kestack/kabuki/types';
import {
  cloudReason,
  logIdOf,
  findComputer,
  findInstance,
  isOfficial,
  pluginTitle,
  reachable,
  shownOf,
  type Saved,
  type Shown,
} from '../../../../logic/shared/index.ts';
import type { StatusShape } from './shape.ts';

type Data = InstanceOf<typeof StatusShape>;

export const savedOf = ({ data }: Data) => data.saved.value;

export const computerOf = (data: Data) =>
  findComputer(savedOf(data), data.model.computer);

export const instanceOf = (data: Data) =>
  findInstance(computerOf(data), data.model.plugin, data.model.instance);

export const onlineOf = (data: Data) => {
  const computer = computerOf(data);
  return computer !== null && reachable(savedOf(data), computer);
};

export const shownFor = (data: Data): Shown | null => {
  const instance = instanceOf(data);
  if (instance === null) return null;
  const live = data.model.live;
  return shownOf(
    live !== null && onlineOf(data) ? { ...instance, status: live } : instance,
  );
};

export const titleOf = ({ model }: Data) => pluginTitle(model.plugin);

export const opensUi = ({ model }: Data) => isOfficial(model.plugin);

export const linesOf = (data: Data) => {
  if (data.model.lines !== null) return data.model.lines;
  const saved = data.data.log.value;
  if (saved._tag === 'Pending') return null;
  const row = saved.value?.[0] as
    | { readonly lines?: ReadonlyArray<string> }
    | undefined;
  return row?.lines ?? [];
};

export const hashOf = (data: Data) => {
  const instance = instanceOf(data);
  const latest = findPlugin(savedOf(data), data.model.plugin)?.hash ?? null;
  if (instance === null || instance.hash === '') return null;
  return {
    short: instance.hash.slice(0, 7),
    latest: latest === null || latest === instance.hash,
  };
};

export const dataPathOf = ({ model }: Data) =>
  `plugins/${model.plugin}/${model.instance}/data`;

export const targetOf = (data: Data) => {
  const computer = computerOf(data);
  return computer === null || computer.url === null || !onlineOf(data)
    ? null
    : { id: computer.id, url: computer.url, key: computer.key };
};

export const liveKey = (data: Data) => {
  const target = targetOf(data);
  return target === null || !savedOf(data).online || instanceOf(data) === null
    ? []
    : [`${target.url} ${target.key}`];
};

export const cloudWhy = (data: Data, needs: string) =>
  cloudReason(savedOf(data), needs);

export const computerBlocked = (data: Data) =>
  !savedOf(data).online || !onlineOf(data);

export const adviceOf = (why: string, computer: string) => {
  if (/docker/i.test(why))
    return `Start Docker on ${computer}, then restart. Or change it to the Process Runner.`;
  const needs = /ke-connect (\d+\.\d+\.\d+)/.exec(why);
  if (needs)
    return `Needs ke-connect ${needs[1]}. Run npx ke-connect@latest on ${computer}.`;
  if (/ready|minute|timed? ?out/i.test(why))
    return 'The log shows how far it got.';
  return 'The log shows why.';
};

export const isErrorLine = (line: string) =>
  /\b(fail(ed|ure)?|error|cannot|refused|exit(ed)? code)\b/i.test(line);

export const sentenceOf = (text: string) =>
  /[.!?…]$/.test(text) ? text : `${text}.`;

export const logArgsOf = ({
  model,
}: {
  readonly model: Pick<
    Data['model'],
    'account' | 'computer' | 'plugin' | 'instance'
  >;
}) => ({
  account: model.account ?? '',
  id: logIdOf({
    computer: model.computer,
    plugin: model.plugin,
    name: model.instance,
  }),
});

const findPlugin = (saved: Saved, name: string) =>
  saved.plugins.find((each) => each.name === name) ?? null;

type CardState = 'Unknown' | 'Starting' | 'Running' | 'Failed' | 'Stopped';

const CARD_TONES = {
  Unknown: 'idle',
  Starting: 'busy',
  Running: 'ready',
  Failed: 'failed',
  Stopped: 'idle',
} as const;

const stateOf = (shown: Shown, online: boolean): CardState => {
  if (!online) return 'Unknown';
  switch (shown._tag) {
    case 'Ready':
      return 'Running';
    case 'Failed':
      return 'Failed';
    case 'Stopped':
      return 'Stopped';
    default:
      return 'Starting';
  }
};

export const cardOf = (data: Data) => {
  const shown = shownFor(data);
  const instance = instanceOf(data);
  const computer = computerOf(data);
  if (shown === null || instance === null || computer === null) return null;
  const { asking } = data.model;
  const state = stateOf(shown, onlineOf(data));
  const runner = instance.runner === 'docker' ? 'in Docker' : 'as a process';
  const restartWhy = computerBlocked(data)
    ? savedOf(data).online
      ? `Restart and the log need ${computer.name} online.`
      : 'You’re offline. Restart needs your Computer.'
    : null;
  const switchWhy = cloudWhy(
    data,
    instance.running ? 'Stopping it' : 'Starting it',
  );
  const hash = hashOf(data);
  const note =
    shown._tag === 'Starting'
      ? (shown.line ?? `Starting ${runner}.`)
      : shown._tag === 'Preparing'
        ? hash === null
          ? `Waiting for ${computer.name} to pick it up.`
          : `Downloading Release ${hash.short}.`
        : shown._tag === 'Ready'
          ? `Running ${runner} on ${computer.name}.`
          : 'You stopped it. Its data is kept.';
  return {
    shown,
    computer,
    state,
    tone: CARD_TONES[state],
    word:
      state === 'Unknown'
        ? 'Unknown right now'
        : state === 'Starting' && asking === 'Restart'
          ? 'Restarting'
          : state,
    note,
    running: instance.running,
    controls:
      state === 'Running' || state === 'Starting' || state === 'Unknown',
    canRestart: state === 'Running' && restartWhy === null && asking === null,
    canRestartFailed: restartWhy === null && asking === null,
    canSwitch: switchWhy === null && asking === null,
    asking,
    why:
      state === 'Unknown'
        ? (switchWhy ?? `It applies when ${computer.name} is back.`)
        : state === 'Failed'
          ? restartWhy
          : state === 'Running'
            ? (switchWhy ?? restartWhy)
            : switchWhy,
  };
};
