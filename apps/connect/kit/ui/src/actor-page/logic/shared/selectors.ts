import type { InstanceOf } from '@kestack/kabuki/types';
import { statusTone } from '@kestack/connect-plugin-contract/shared';
import type { StatusTone } from '@kestack/connect-plugin-contract/shared';
import { lastSeenOf, pickedOf } from '../../../shared/index.js';
import type { Computer } from '../../../shared/index.js';
import type { PageShape, Place } from './shape.js';

type Data = InstanceOf<typeof PageShape>;

export type Standing =
  | 'ready'
  | 'connecting'
  | 'away'
  | 'starting'
  | 'failed'
  | 'stopped'
  | 'outdated'
  | 'unreached';

export interface Listed {
  readonly id: string;
  readonly name: string;
  readonly standing: Standing;
  readonly tone: StatusTone;
  readonly text: string;
  readonly why: string | null;
  readonly progress: number | null;
}

export interface Line {
  readonly tone: StatusTone | null;
  readonly text: string;
}

export interface Message {
  readonly about:
    | 'computer'
    | 'connecting'
    | 'starting'
    | 'offline'
    | 'silent'
    | 'failed'
    | 'stopped'
    | 'outdated'
    | 'nowhere';
  readonly title: string;
  readonly text: string;
  readonly offers: 'pick' | 'reload' | 'connect' | null;
  readonly progress: boolean | number;
}

const standingOf = ({ online, status, updateRequired }: Computer): Standing => {
  if (!online) return 'away';
  if (updateRequired === true) return 'outdated';
  switch (status?._tag) {
    case 'Preparing':
    case 'Starting':
      return 'starting';
    case 'Failed':
      return 'failed';
    case 'Stopped':
      return 'stopped';
    default:
      return 'ready';
  }
};

const PERCENT = /(\d{1,3})\s?%/;

const progressOf = (line: string | null): number | null => {
  const found = line === null ? null : PERCENT.exec(line);
  return found === null ? null : Math.min(1, Number(found[1]) / 100);
};

const TONE = {
  ready: 'ready',
  connecting: 'busy',
  away: 'idle',
  starting: 'busy',
  failed: 'failed',
  stopped: 'idle',
  outdated: 'idle',
  unreached: 'idle',
} as const satisfies Record<Standing, StatusTone>;

const TEXT = {
  ready: 'Online',
  connecting: 'Connecting…',
  away: 'Away',
  starting: 'Getting ready',
  failed: 'Not working',
  stopped: 'Stopped',
  outdated: 'Update required',
} as const satisfies Record<Exclude<Standing, 'unreached'>, string>;

const unreachedText = ({ model }: Data) =>
  model.reach._tag === 'Offline'
    ? `This ${model.device} is offline`
    : 'Connect isn’t answering';

const listedOf = (data: Data, computer: Computer): Listed => {
  const { model } = data;
  const standing: Standing =
    model.reach._tag !== 'Answers'
      ? 'unreached'
      : model.session === null
        ? 'connecting'
        : standingOf(computer);
  const status = computer.status ?? null;
  const line = status?._tag === 'Starting' ? status.line : null;
  const said =
    standing === 'ready' && status?._tag === 'Ready'
      ? (status.line ?? null)
      : standing === 'starting'
        ? line
        : null;
  return {
    id: computer.id,
    name: computer.name,
    standing,
    tone:
      standing === 'ready' && status !== null
        ? statusTone(status)
        : TONE[standing],
    text:
      standing === 'unreached'
        ? unreachedText(data)
        : said === null
          ? TEXT[standing]
          : standing === 'ready'
            ? `${TEXT.ready} · ${said}`
            : said,
    why: standing === 'failed' && status?._tag === 'Failed' ? status.why : null,
    progress: standing === 'starting' ? progressOf(line) : null,
  };
};

export const everyOf = (data: Data): ReadonlyArray<Listed> =>
  (data.model.session?.computers ?? lastSeenOf(data.data.computers.value)).map(
    (computer) => listedOf(data, computer),
  );

const wantedOf = (data: Data) => {
  const { model } = data;
  const sources = [model.picked, pickedOf(data.data.picked.value)];
  const every = everyOf(data);
  for (const id of sources) {
    const found = every.find((each) => each.id === id);
    if (found !== undefined) return found;
  }
  const seen = new Set(
    lastSeenOf(data.data.computers.value)
      .filter(({ online }) => online)
      .map(({ id }) => id),
  );
  return (
    every.find(({ standing }) => standing === 'ready') ??
    every.find(({ standing, id }) => standing !== 'away' && seen.has(id)) ??
    every[0] ??
    null
  );
};

export const chosenOf = (data: Data): Listed | null =>
  data.model.shows === 'one' ? wantedOf(data) : null;

const pickedKnown = ({ model, data }: Data) =>
  model.waited ||
  (data.picked.status !== 'initial' && data.picked.value._tag !== 'Pending');

export const settlingOf = (data: Data): ReadonlyArray<string> => {
  const chosen = chosenOf(data);
  return data.model.session === null ||
    !pickedKnown(data) ||
    chosen === null ||
    chosen.id === data.model.picked
    ? []
    : [chosen.id];
};

const toWatchOf = (data: Data): ReadonlyArray<string> => {
  if (data.model.shows === 'all') return everyOf(data).map(({ id }) => id);
  const chosen = chosenOf(data);
  return chosen === null ? [] : [chosen.id];
};

export const watchingOf = (data: Data): ReadonlyArray<string> => {
  const watch = JSON.stringify(toWatchOf(data));
  return watch === JSON.stringify(data.model.watched) ? [] : [watch];
};

export const savedArgsOf = ({ model }: Pick<Data, 'model'>) => ({
  computers: model.watched,
});

const quiet = ({ model }: Data) =>
  model.session === null && model.reach._tag === 'Answers' && !model.waited;

const reachable = (data: Data, computer: Listed) =>
  computer.standing === 'ready' ||
  (computer.standing === 'connecting' && quiet(data));

const SAY = {
  ready: (name: string) => name,
  connecting: (name: string) => `Connecting to ${name}`,
  away: (name: string) => `${name} is away`,
  starting: (name: string) => `Getting ready on ${name}`,
  failed: (name: string) => `Not working on ${name}`,
  stopped: (name: string) => `Stopped on ${name}`,
  outdated: (name: string) => `Update required on ${name}`,
} as const satisfies Record<
  Exclude<Standing, 'unreached'>,
  (name: string) => string
>;

const sayOf = (data: Data, computer: Listed) =>
  computer.standing === 'unreached'
    ? unreachedText(data)
    : SAY[computer.standing](computer.name);

const placeOf = (data: Data, computer: Listed): Place => {
  const can = reachable(data, computer);
  return {
    id: computer.id,
    name: computer.name,
    reachable: can,
    confirmed: can && data.model.session !== null,
    trouble: can ? null : { tone: computer.tone, text: sayOf(data, computer) },
  };
};

export const chatTargetOf = (data: Data): string | null =>
  chosenOf(data)?.id ??
  placesOf(data).find(({ reachable }) => reachable)?.id ??
  null;

export const placesOf = (data: Data): ReadonlyArray<Place> =>
  everyOf(data).map((computer) => placeOf(data, computer));

const NOBODY: Place = {
  id: '',
  name: '',
  reachable: false,
  confirmed: false,
  trouble: null,
};

export const givenOf = (data: Data) => {
  const computers = placesOf(data);
  if (data.model.shows === 'all') return { computers };
  const chosen = chosenOf(data);
  return {
    computer: chosen === null ? NOBODY : placeOf(data, chosen),
    computers,
  };
};

const shownOf = (data: Data): ReadonlyArray<Listed> => {
  if (data.model.shows === 'all') return everyOf(data);
  const chosen = chosenOf(data);
  return chosen === null ? [] : [chosen];
};

export const releaseOf = ({ model }: Data) => model.session?.release ?? null;

const updatingOf = (data: Data): ReadonlyArray<Listed> => {
  const newest = releaseOf(data)?.version ?? null;
  if (newest === null) return [];
  const behind = new Set(
    (data.model.session?.computers ?? [])
      .filter(({ version }) => version != null && version !== newest)
      .map(({ id }) => id),
  );
  return shownOf(data).filter(
    ({ id, standing }) => standing === 'ready' && behind.has(id),
  );
};

export const updatingOn = (names: ReadonlyArray<string>) =>
  names.length === 1
    ? `Updating on ${names[0]}…`
    : `Updating on ${names.length} Computers…`;

export const updatingNamesOf = (data: Data): ReadonlyArray<string> =>
  updatingOf(data).map(({ name }) => name);

const countText = (count: number) =>
  count === 0
    ? 'No Computer yet'
    : count === 1
      ? '1 Computer'
      : `${count} Computers`;

const namedLine = (data: Data): Line => {
  const every = everyOf(data);
  const only = chosenOf(data) ?? (every.length === 1 ? every[0]! : null);
  if (only !== null) return { tone: null, text: only.name };
  if (every.length === 0 && data.model.session === null)
    return { tone: null, text: '' };
  return { tone: null, text: countText(every.length) };
};

const calmLine = (data: Data): Line => {
  const names = updatingNamesOf(data);
  if (names.length === 0) return namedLine(data);
  return {
    tone: 'busy',
    text: data.model.shows === 'one' ? 'Updating…' : updatingOn(names),
  };
};

const allLine = (data: Data, every: ReadonlyArray<Listed>): Line => {
  const bad = every.filter(({ standing }) => standing !== 'ready');
  const [first] = bad;
  if (first === undefined) return calmLine(data);
  if (bad.length === 1) return { tone: first.tone, text: sayOf(data, first) };
  return {
    tone: bad.some(({ standing }) => standing === 'failed') ? 'failed' : 'idle',
    text: `${every.length - bad.length} of ${every.length} Computers online`,
  };
};

const noneAvailable = (every: ReadonlyArray<Listed>) =>
  every.length > 1 && every.every(({ standing }) => standing === 'away');

export const lineOf = (data: Data): Line => {
  const { model } = data;
  const every = everyOf(data);
  if (data.state._tag === 'Blank' || every.length === 0 || quiet(data))
    return namedLine(data);
  if (model.reach._tag !== 'Answers')
    return { tone: 'idle', text: unreachedText(data) };
  const chosen = chosenOf(data);
  if (model.session === null)
    return {
      tone: 'busy',
      text: chosen === null ? 'Connecting…' : sayOf(data, chosen),
    };
  if (noneAvailable(every))
    return { tone: 'idle', text: 'No Computer is available' };
  if (chosen === null) return allLine(data, every);
  return chosen.standing === 'ready'
    ? calmLine(data)
    : { tone: chosen.tone, text: sayOf(data, chosen) };
};

const savedKnown = (data: Data) => data.data.saved.status === 'ready';

const savedOn = (data: Data, id: string) =>
  savedKnown(data) && data.data.saved.value.includes(id);

const toShow = (data: Data) =>
  shownOf(data).some(
    (computer) => computer.standing === 'ready' || savedOn(data, computer.id),
  );

const stillLearning = (data: Data) => {
  if (data.model.waited) return false;
  const { computers } = data.data;
  return (
    quiet(data) ||
    computers.status === 'initial' ||
    !pickedKnown(data) ||
    !savedKnown(data) ||
    watchingOf(data).length > 0
  );
};

const turned = (data: Data): 'Shown' | 'Blank' | null => {
  if (toShow(data)) return pickedKnown(data) ? 'Shown' : null;
  if (stillLearning(data)) return null;
  const switching =
    data.state._tag === 'Shown' &&
    (!savedKnown(data) || watchingOf(data).length > 0);
  return switching ? null : 'Blank';
};

export const turnsOf = (data: Data): ReadonlyArray<'Shown' | 'Blank'> => {
  const to = turned(data);
  return to === null || to === data.state._tag ? [] : [to];
};

export const brokenOf = (data: Data): ReadonlyArray<Listed> =>
  everyOf(data).filter(({ standing }) => standing === 'failed');

export const refusedOf = (
  data: Data,
  computer: string | null,
): string | null => {
  const broken = brokenOf(data).map(({ id }) => id);
  const whys = data.model.refused
    .filter(
      (each) =>
        broken.includes(each.computer) &&
        (computer === null || each.computer === computer),
    )
    .map(({ why }) => why);
  return whys.length === 0 ? null : [...new Set(whys)].join(' ');
};

const NOTHING_SAVED = 'Nothing from it is saved here yet.';

const startingMessage = (data: Data, computer: Listed): Message => ({
  about: 'starting',
  title: `Getting ${data.model.title} ready…`,
  text:
    computer.text === TEXT.starting
      ? `It’s starting on ${computer.name}.`
      : `${computer.name}: ${computer.text}`,
  offers: null,
  progress: computer.progress ?? true,
});

const failedMessage = (data: Data, computer: Listed): Message => ({
  about: 'failed',
  title: `${data.model.title} isn’t working`,
  text: `On ${computer.name}: ${computer.why ?? 'it stopped.'}`,
  offers: 'reload',
  progress: false,
});

const awayMessage = (
  data: Data,
  every: ReadonlyArray<Listed>,
  chosen: Listed | null,
): Message =>
  every.length > 1 && (chosen === null || noneAvailable(every))
    ? {
        about: 'computer',
        title: 'No Computer is available',
        text: `Turn one on, and ${data.model.title} opens by itself.`,
        offers: null,
        progress: false,
      }
    : {
        about: 'computer',
        title: `${(chosen ?? every[0])!.name} is away`,
        text:
          every.length > 1
            ? NOTHING_SAVED
            : `Turn it on, and ${data.model.title} opens by itself.`,
        offers: every.length > 1 ? 'pick' : null,
        progress: false,
      };

const stoppedMessage = (
  data: Data,
  computer: Listed,
  several: boolean,
): Message => ({
  about: 'stopped',
  title: `${data.model.title} is stopped`,
  text: `Start it again on ${computer.name} from Computers in Connect.`,
  offers: several && data.model.shows === 'one' ? 'pick' : null,
  progress: false,
});

const outdatedMessage = (
  data: Data,
  computer: Listed,
  several: boolean,
): Message => ({
  about: 'outdated',
  title: `${data.model.title} needs an update`,
  text: `Update it on ${computer.name} from Computers in Connect.`,
  offers: several && data.model.shows === 'one' ? 'pick' : null,
  progress: false,
});

const ORDER: ReadonlyArray<Standing> = [
  'starting',
  'failed',
  'outdated',
  'stopped',
];

const tellingOf = (data: Data, every: ReadonlyArray<Listed>) =>
  chosenOf(data) ??
  ORDER.flatMap((wanted) =>
    every.filter(({ standing }) => standing === wanted),
  )[0] ??
  null;

export const messageOf = (data: Data): Message => {
  const { title, device, reach, session } = data.model;
  if (reach._tag === 'Offline')
    return {
      about: 'offline',
      title: `This ${device} is offline`,
      text: `Nothing is saved here yet. ${title} opens once you’re back online.`,
      offers: null,
      progress: false,
    };
  if (reach._tag === 'Silent')
    return {
      about: 'silent',
      title: 'Connect isn’t answering',
      text: `${title} opens by itself once it does.`,
      offers: null,
      progress: true,
    };
  const every = everyOf(data);
  const several = every.length > 1;
  const telling = tellingOf(data, every);
  if (session === null)
    return {
      about: 'connecting',
      title: 'Connecting…',
      text: `Reaching ${telling?.name ?? 'your Computers'}. The first time takes a moment.`,
      offers: null,
      progress: true,
    };
  if (every.length === 0)
    return {
      about: 'nowhere',
      title: `${title} isn’t on any Computer`,
      text: 'Turn it on for a Computer in Connect.',
      offers: 'connect',
      progress: false,
    };
  switch (telling?.standing) {
    case 'starting':
      return startingMessage(data, telling);
    case 'failed':
      return failedMessage(data, telling);
    case 'stopped':
      return stoppedMessage(data, telling, several);
    case 'outdated':
      return outdatedMessage(data, telling, several);
    default:
      return awayMessage(data, every, telling);
  }
};

export const servedOf = ({ model }: Data) => model.session?.ui ?? null;
