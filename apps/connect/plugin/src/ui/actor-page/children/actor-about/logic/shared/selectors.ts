import type { InstanceOf } from '@kestack/kabuki/types';
import { accountBytes, type Usage } from '../../../../../shared/index.js';
import { updatingOn } from '../../../../logic/shared/index.js';
import type { AboutShape, Kept, Reading } from './shape.js';

type Data = InstanceOf<typeof AboutShape>;

const UNITS = ['bytes', 'KB', 'MB', 'GB', 'TB'] as const;

export const bytesText = (bytes: number): string => {
  if (bytes < 1024) return bytes === 0 ? 'Nothing' : `${bytes} bytes`;
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < UNITS.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = size < 10 ? 1 : 0;
  return `${size.toLocaleString('en', { maximumFractionDigits: digits })} ${UNITS[unit]}`;
};

export const keptOf = (usage: Usage, account: string): Kept => {
  const mine = usage.accounts.find((each) => each.account === account);
  const others = usage.accounts.filter((each) => each.account !== account);
  const othersBytes = others.reduce((sum, each) => sum + accountBytes(each), 0);
  return {
    _tag: 'Measured',
    total:
      usage.deviceBytes +
      othersBytes +
      (mine === undefined ? 0 : accountBytes(mine)),
    computers: (mine?.computers ?? []).map((each) => ({
      id: each.computer,
      bytes: each.rowBytes + each.fileBytes,
    })),
    others: { count: others.length, bytes: othersBytes },
  };
};

interface Fact {
  readonly title: string;
  readonly caption: string | null;
  readonly busy: boolean;
}

const fact = (title: string, caption: string | null, busy = false): Fact => ({
  title,
  caption,
  busy,
});

const versionOf = ({ props, data }: Data): Fact => {
  const loaded = data.loaded.value?.version ?? null;
  const update = data.loaded.value?.update ?? null;
  const { served } = props;
  if (update === 'offline')
    return loaded === null
      ? fact('Version unknown', 'Offline')
      : fact(`Version ${loaded}`, 'Offline');
  if (served === null)
    return loaded === null
      ? fact('Version unknown', null)
      : fact(`Version ${loaded}`, null);
  if (loaded === null || loaded === served)
    return fact(`Version ${served}`, 'Up to date');
  if (update === 'stuck')
    return fact(`Version ${loaded}`, `${served} opens next time`);
  return fact(`Updating to ${served}…`, 'The page reloads by itself', true);
};

export interface KeptRow {
  readonly id: string;
  readonly name: string;
  readonly size: string;
}

export const keptRowsOf = ({ props, data }: Data): ReadonlyArray<KeptRow> => {
  const kept = data.kept.value;
  if (kept === null || kept._tag === 'Unmeasured') return [];
  const names = new Map(props.names.map(({ id, name }) => [id, name]));
  const listed = kept.computers
    .filter(({ bytes }) => bytes > 0)
    .map(({ id, bytes }) => ({
      id,
      known: names.has(id),
      name: names.get(id) ?? 'A Computer no longer listed',
      size: bytesText(bytes),
    }))
    .sort(
      (one, other) =>
        Number(other.known) - Number(one.known) ||
        one.name.localeCompare(other.name),
    );
  const { count, bytes } = kept.others;
  return [
    ...listed,
    ...(count === 0
      ? []
      : [
          {
            id: 'others',
            name: count === 1 ? 'Another account' : `${count} other accounts`,
            size: bytesText(bytes),
          },
        ]),
  ];
};

export const totalOf = ({ data }: Data): string | null => {
  const kept = data.kept.value;
  if (kept === null) return null;
  return kept._tag === 'Unmeasured' ? 'Unknown' : bytesText(kept.total);
};

type Installed = Data['data']['installed']['value'];

export const idle = (installed: Installed): boolean =>
  installed !== null && installed.busy === null;

interface InstalledFact extends Fact {
  readonly action: 'check' | 'update' | null;
}

const dayOf = (at: number) =>
  new Date(at).toLocaleDateString('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

const captionOf = (installed: NonNullable<Installed>): string => {
  if (installed.busy === 'checking') return 'Checking for updates…';
  if (installed.busy === 'updating')
    return installed.newer === null
      ? 'Updating…'
      : `Updating to ${installed.newer}…`;
  if (installed.failed !== null) return installed.failed;
  if (installed.newer !== null) return `Version ${installed.newer} is ready`;
  return `Installed ${dayOf(installed.installedAt)}`;
};

const installedOf = ({ data }: Data): InstalledFact | null => {
  const installed = data.installed.value;
  if (installed === null) return null;
  return {
    title: `Version ${installed.version}`,
    caption: captionOf(installed),
    busy: installed.busy !== null,
    action:
      installed.busy !== null
        ? null
        : installed.newer === null
          ? 'check'
          : 'update',
  };
};

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

const SPANS = [
  { size: YEAR, word: 'year' },
  { size: MONTH, word: 'month' },
  { size: DAY, word: 'day' },
  { size: HOUR, word: 'hour' },
  { size: MINUTE, word: 'minute' },
  { size: SECOND, word: 'second' },
] as const;

const spanOf = (age: number) => SPANS.find(({ size }) => age >= size) ?? null;

export const builtText = (builtAt: number, now: number): string => {
  const age = now - builtAt;
  const span = spanOf(age);
  if (span === null) return 'Built just now';
  const count = Math.floor(age / span.size);
  return `Built ${count} ${span.word}${count === 1 ? '' : 's'} ago`;
};

export const nextWordingIn = (builtAt: number, now: number): number => {
  const age = now - builtAt;
  if (age < 0) return Math.min(SECOND - age, MINUTE);
  const size = spanOf(age)?.size ?? SECOND;
  const larger = SPANS.findLast((span) => span.size > age)?.size ?? Infinity;
  return Math.min(size - (age % size), larger - age);
};

export const exactText = (at: number, timeZone?: string): string =>
  new Date(at).toLocaleString('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    ...(timeZone === undefined ? {} : { timeZone }),
  });

export interface Built {
  readonly text: string;
  readonly label: string;
  readonly iso: string;
}

const builtOf = (builtAt: number | null, { model }: Data): Built | null => {
  if (builtAt === null) return null;
  const iso = new Date(builtAt).toISOString();
  if (model.exact) {
    const text = `Built ${exactText(builtAt)}`;
    return { text, label: `${text}. Show how long ago`, iso };
  }
  if (model.now === null) return null;
  const text = builtText(builtAt, model.now);
  return { text, label: `${text}. Show the exact time`, iso };
};

export interface VersionRow {
  readonly title: string;
  readonly release: string | null;
  readonly note: string | null;
  readonly caption: string | null;
  readonly built: Built | null;
  readonly busy: boolean;
  readonly action: 'check' | 'update' | null;
}

const onItsWay = (
  { props }: Data,
  runs: string,
  newest: string,
): string | null => {
  if (props.updating.length === 0) return null;
  return runs === newest
    ? updatingOn(props.updating)
    : `Updating to ${newest}…`;
};

const pageSays = (
  data: Data,
  runs: string,
  newest: string,
): Pick<VersionRow, 'caption' | 'busy'> => {
  const loaded = data.data.loaded.value?.version ?? null;
  const update = data.data.loaded.value?.update ?? null;
  const { served } = data.props;
  if (update === 'offline') return { caption: 'Offline', busy: false };
  const coming = onItsWay(data, runs, newest);
  if (coming !== null) return { caption: coming, busy: true };
  if (loaded !== null && served !== null && loaded !== served)
    return update === 'stuck'
      ? { caption: `${served} opens next time`, busy: false }
      : { caption: `Updating to ${served}…`, busy: true };
  return { caption: runs === newest ? 'Up to date' : null, busy: false };
};

const installedSays = (
  data: Data,
  installed: NonNullable<Installed>,
  newest: string,
): Pick<VersionRow, 'caption' | 'busy'> => {
  const settled =
    installed.busy === null &&
    installed.failed === null &&
    installed.newer === null;
  const coming = settled ? onItsWay(data, installed.version, newest) : null;
  return {
    caption: coming ?? captionOf(installed),
    busy: installed.busy !== null,
  };
};

const LAST_DATE = 8.64e15;

const datable = (at: number | null): at is number =>
  at !== null && Math.abs(at) <= LAST_DATE;

const runsOf = ({ props, data }: Data): string | null =>
  data.installed.value?.version ??
  data.loaded.value?.version ??
  props.served ??
  null;

const builtAtOf = (data: Data): number | null => {
  const { release } = data.props;
  return release !== null &&
    runsOf(data) === release.version &&
    datable(release.builtAt)
    ? release.builtAt
    : null;
};

export const builtKeysOf = (data: Data): ReadonlyArray<string> => {
  const builtAt = builtAtOf(data);
  return builtAt === null || data.model.exact ? [] : [String(builtAt)];
};

const plainRow = (data: Data): VersionRow => {
  const installed = installedOf(data);
  const { title, caption, busy } = installed ?? versionOf(data);
  return {
    title,
    release: null,
    note: null,
    caption,
    built: null,
    busy,
    action: installed?.action ?? null,
  };
};

export const versionRowOf = (data: Data): VersionRow => {
  const { release } = data.props;
  const runs = runsOf(data);
  if (release === null || runs === null) return plainRow(data);
  const installed = data.data.installed.value;
  const current = runs === release.version;
  const said =
    installed === null
      ? pageSays(data, runs, release.version)
      : installedSays(data, installed, release.version);
  return {
    title: 'Version',
    release: runs,
    note: current && release.note !== '' ? release.note : null,
    ...said,
    built: builtOf(builtAtOf(data), data),
    action: said.busy ? null : (installedOf(data)?.action ?? null),
  };
};

export const notesArgsOf = ({ props }: Pick<Data, 'props'>) => ({
  computer: props.computer,
});

export const notesOf = (notes: {
  readonly skill: string | null;
  readonly learnings: string;
}) => ({ _tag: 'Read' as const, ...notes });

export interface NoteRow {
  readonly reading: Reading;
  readonly title: string;
  readonly caption: string;
  readonly text: string | null;
}

const computerName = ({ props }: Data) =>
  props.names.find(({ id }) => id === props.computer)?.name ?? 'this Computer';

export const noteRowsOf = (data: Data): ReadonlyArray<NoteRow> => {
  const notes = data.data.notes.value;
  if (data.props.computer === null || notes === null) return [];
  if (notes._tag === 'Unread')
    return [
      {
        reading: 'skill',
        title: 'Skill',
        caption: notes.why,
        text: null,
      },
    ];
  const learned = notes.learnings.trim();
  return [
    {
      reading: 'skill',
      title: 'Skill',
      caption:
        notes.skill === null
          ? 'This app has no Skill yet'
          : 'What the agent knows of this app',
      text: notes.skill,
    },
    {
      reading: 'learnings',
      title: 'Learnings',
      caption:
        learned === ''
          ? `Nothing learned on ${computerName(data)} yet`
          : `What the agent learned on ${computerName(data)}`,
      text: learned === '' ? null : learned,
    },
  ];
};

export const readingOf = (data: Data): NoteRow | null =>
  noteRowsOf(data).find(({ reading }) => reading === data.model.reading) ??
  null;
