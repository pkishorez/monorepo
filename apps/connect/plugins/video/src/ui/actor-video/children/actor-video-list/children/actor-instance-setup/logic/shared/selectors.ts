import type { InstanceOf } from '@kestack/kabuki/types';
import type { Browser } from '@kestack/connect-plugin-video/api';
import {
  type Block,
  type Mark,
  type SetupRow,
} from '../../../../../../logic/shared/index.ts';
import type { InstanceSetupShape } from './shape.ts';

type Data = InstanceOf<typeof InstanceSetupShape>;

type Status = SetupRow['status'];

export const stepsOf = ({ data }: Pick<Data, 'data'>) => {
  const result = data.steps.value;
  return result._tag === 'Pending' ? [] : (result.value ?? []);
};

export const isReadyOf = (data: Pick<Data, 'data'>) =>
  stepsOf(data).some(
    ({ id, status }) => id === 'ready' && status._tag === 'Done',
  );

export const sheetOf = ({ model }: Pick<Data, 'model'>) => model.sheet;

const TOOLS = ['ffmpeg', 'ffprobe', 'yt-dlp', 'claude'];

export type Stage = {
  readonly key: string;
  readonly title: string;
  readonly mark: Mark;
  readonly progress: number | null;
  readonly detail: string | null;
  readonly fixable: boolean;
};

const markOf = (status: Status): Mark => {
  switch (status._tag) {
    case 'Pending':
      return 'pending';
    case 'Running':
      return 'running';
    case 'Done':
      return 'done';
    case 'Warning':
      return 'warning';
    case 'Blocked':
      return 'failed';
  }
};

const toolsMarkOf = (statuses: ReadonlyArray<Status>): Mark => {
  const tags = new Set(statuses.map(({ _tag }) => _tag));
  if (tags.has('Blocked')) return 'failed';
  if (statuses.length > 0 && statuses.every(({ _tag }) => _tag === 'Done'))
    return 'done';
  if (tags.has('Running')) return 'running';
  return 'pending';
};

const listed = (names: ReadonlyArray<string>) =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

const DOWNLOADING: Readonly<Record<string, string>> = {
  'speech-runtime': 'Installing the speech runtime',
  'speech-model': 'Downloading the speech model',
};

const runningDetail = (name: string, detail: string) => {
  const doing = DOWNLOADING[name] ?? 'Working';
  return detail === 'starting' ? `${doing}…` : `${doing} · ${detail}`;
};

const detailOf = (name: string, status: Status) => {
  switch (status._tag) {
    case 'Pending':
      return null;
    case 'Running':
      return runningDetail(name, status.detail);
    case 'Done':
      return name === 'cookies'
        ? 'yt-dlp uses your browser’s YouTube sign-in.'
        : null;
    case 'Warning':
      return 'Not set up, so YouTube may refuse some downloads.';
    case 'Blocked':
      return status.message;
  }
};

const progressOf = (status: Status) =>
  status._tag === 'Running' && status.percent !== null
    ? status.percent / 100
    : null;

const PENDING: Status = { _tag: 'Pending' };

export const stagesOf = (data: Pick<Data, 'data'>): ReadonlyArray<Stage> => {
  const rows = stepsOf(data);
  const find = (name: string) =>
    rows.find(({ id }) => id === name)?.status ?? PENDING;
  const tools = rows.filter(({ id }) => TOOLS.includes(id));
  const toolsMark = toolsMarkOf(tools.map(({ status }) => status));
  const stage = (key: string, title: string): Stage => {
    const status = find(key);
    return {
      key,
      title,
      mark: markOf(status),
      progress: progressOf(status),
      detail: detailOf(key, status),
      fixable: status._tag === 'Warning',
    };
  };
  const stages: ReadonlyArray<Stage> = [
    {
      key: 'tools',
      title: 'Tools',
      mark: toolsMark,
      progress: null,
      detail:
        toolsMark === 'done'
          ? listed(tools.map(({ title }) => title))
          : toolsMark === 'failed'
            ? listed(
                tools
                  .filter(({ status }) => status._tag === 'Blocked')
                  .map(({ title }) => title),
              ) + ' missing'
            : null,
      fixable: false,
    },
    stage('cookies', 'Browser sign-in'),
    stage('speech-runtime', 'Speech runtime'),
    stage('speech-model', 'Speech model'),
  ];
  const settled = (mark: Mark) =>
    mark === 'done' || mark === 'warning' || mark === 'failed';
  const blocked = stages.some(({ mark }) => mark === 'failed');
  const next = stages.findIndex(({ mark }) => !settled(mark));
  return stages.map((each, at) =>
    !blocked && at === next && each.mark === 'pending'
      ? { ...each, mark: 'running' }
      : each,
  );
};

const DOING: Readonly<Record<string, string>> = {
  tools: 'Checking the tools',
  'speech-runtime': 'Installing the speech runtime',
  'speech-model': 'Downloading the speech model',
};

export type SetupLine = { readonly label: string; readonly overall: number };

const partOf = ({ mark, progress }: Stage) =>
  mark === 'done' ? 1 : mark === 'running' ? (progress ?? 0) : 0;

export const setupLineOf = (stages: ReadonlyArray<Stage>): SetupLine => {
  const counted = stages.filter(({ key }) => key in DOING);
  const total = counted.reduce((sum, stage) => sum + partOf(stage), 0);
  const now =
    counted.find(({ mark }) => mark === 'running') ??
    counted.find(({ mark }) => mark !== 'done');
  return {
    label: now === undefined ? 'Setting up' : `Setting up · ${DOING[now.key]}`,
    overall: counted.length === 0 ? 0 : total / counted.length,
  };
};

const isToolsDone = (stages: ReadonlyArray<Stage>) =>
  stages.some(({ key, mark }) => key === 'tools' && mark === 'done');

export type Blocked = {
  readonly key: string;
  readonly message: string;
  readonly instruction: string;
  readonly command: string | null;
};

export const blockedOf = (data: Pick<Data, 'data'>): ReadonlyArray<Blocked> =>
  stepsOf(data).flatMap(({ id, status }) =>
    status._tag === 'Blocked'
      ? [
          {
            key: id,
            message: status.message,
            instruction: status.instruction,
            command: status.command,
          },
        ]
      : [],
  );

export const commandsOf = (blocked: ReadonlyArray<Blocked>) => [
  ...new Set(
    blocked.flatMap(({ command }) => (command === null ? [] : [command])),
  ),
];

export const browsersOf = (
  data: Pick<Data, 'data'>,
): ReadonlyArray<Browser> => {
  const cookies = stepsOf(data).find(({ id }) => id === 'cookies')?.status;
  return cookies?._tag === 'Warning' ? cookies.browsers : [];
};

export const isWarnedOf = (data: Pick<Data, 'data'>) =>
  stepsOf(data).some(
    ({ id, status }) => id === 'cookies' && status._tag === 'Warning',
  );

export const chosenBrowserOf = (data: Pick<Data, 'data' | 'model'>) => {
  const browsers = browsersOf(data);
  const picked = data.model.browser;
  return picked !== null && browsers.includes(picked)
    ? picked
    : (browsers[0] ?? null);
};

export const BROWSER_NAMES: Readonly<Record<Browser, string>> = {
  brave: 'Brave',
  chrome: 'Chrome',
  chromium: 'Chromium',
  edge: 'Edge',
  firefox: 'Firefox',
  opera: 'Opera',
  safari: 'Safari',
  vivaldi: 'Vivaldi',
  whale: 'Whale',
};

export type Card =
  | { readonly _tag: 'Unknown' }
  | { readonly _tag: 'Ready'; readonly warned: boolean }
  | {
      readonly _tag: 'Setting';
      readonly stages: ReadonlyArray<Stage>;
      readonly line: SetupLine;
      readonly warned: boolean;
      readonly blocked: ReadonlyArray<Blocked>;
    };

export const cardOf = (data: Pick<Data, 'data'>): Card => {
  if (stepsOf(data).length === 0) return { _tag: 'Unknown' };
  if (isReadyOf(data)) return { _tag: 'Ready', warned: isWarnedOf(data) };
  const stages = stagesOf(data);
  return {
    _tag: 'Setting',
    stages,
    line: setupLineOf(stages),
    warned: isWarnedOf(data) && isToolsDone(stages),
    blocked: blockedOf(data),
  };
};

export const writeReasonOf = (
  block: Block | null,
  computerName: string,
): string | null => {
  switch (block) {
    case null:
      return null;
    case 'Offline':
      return 'You’re offline. Try again once you’re back.';
    case 'Away':
      return `${computerName} is offline. Try again once it’s back.`;
    case 'NotRunning':
      return `Video isn’t running on ${computerName}.`;
  }
};

export const isBlockedOf = ({ props }: Pick<Data, 'props'>) =>
  props.block !== null;
