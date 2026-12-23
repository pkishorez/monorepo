import type { InstanceOf } from '@kestack/kabuki/types';
import {
  computersSeen,
  hasComputers,
  linkTo,
} from '../../../../../shared/index.ts';
import { runningOn } from '../../../shared/index.ts';
import type { OpenAppShape } from '../shape.ts';

type Instance = InstanceOf<typeof OpenAppShape>;

type Seen = Pick<Instance, 'state' | 'props'> & {
  readonly data?: Partial<Instance['data']>;
};

interface News {
  readonly title: string;
  readonly line: string;
  readonly isBusy: boolean;
  readonly next: 'choose where' | 'choose another' | 'try again' | null;
}

const names = new Intl.ListFormat('en', { type: 'disjunction' });

export const choices = (seen: Seen) => runningOn(seen, seen.props.app.id);

export const isChoice = (seen: Seen, computerId: string) =>
  choices(seen).some((computer) => computer.computerId === computerId);

export const appToRecall = (seen: Seen) =>
  hasComputers(seen) ? [seen.props.app.id] : [];

export const firstOnline = (seen: Seen) =>
  choices(seen)
    .filter((computer) => linkTo(seen.props.connections, computer) === 'Online')
    .slice(0, 1)
    .map(({ computerId }) => computerId);

const computerShown = (seen: Seen) => {
  const { state } = seen;
  return state._tag === 'Shown'
    ? (computersSeen(seen).find(
        ({ computerId }) => computerId === state.computerId,
      ) ?? null)
    : null;
};

const appHere = (seen: Seen) => {
  const { state, props } = seen;
  if (state._tag !== 'Shown') return null;
  return (
    props.connections[state.computerId]?.seen?.apps.find(
      ({ id }) => id === props.app.id,
    ) ?? null
  );
};

export const versionShown = (seen: Seen) => {
  const computer = computerShown(seen);
  const app = appHere(seen);
  if (
    computer === null ||
    computer.status._tag === 'Stopped' ||
    app === null ||
    !isChoice(seen, computer.computerId)
  )
    return null;
  return app.status._tag === 'Running' || app.status._tag === 'Updating'
    ? app.version
    : null;
};

export const frameKeys = (seen: Seen) => {
  const { state } = seen;
  const version = versionShown(seen);
  return state._tag === 'Shown' && state.why === null && version !== null
    ? [`${state.computerId}@${version}`]
    : [];
};

export const serverShown = (seen: Seen) => {
  const status = computerShown(seen)?.status;
  const app = appHere(seen);
  if (status?._tag !== 'Online' || app === null) return null;
  return app.status._tag === 'Running' || app.status._tag === 'Updating'
    ? { url: `${status.address}/apps/${app.id}`, key: app.status.key }
    : null;
};

export const frameElement = (id: string) => `connect-app-${id}`;

export const awayLine = (seen: Seen) => {
  const computer = computerShown(seen);
  return computer !== null &&
    frameKeys(seen).length > 0 &&
    linkTo(seen.props.connections, computer) === 'Unreached'
    ? `Can’t reach ${computer.name}. Trying again…`
    : null;
};

const busy = (title: string): News => ({
  title,
  line: '',
  isBusy: true,
  next: null,
});

const whileWaiting = (seen: Seen): News => {
  const { app, connections } = seen.props;
  const links = choices(seen).map((computer) => ({
    name: computer.name,
    link: linkTo(connections, computer),
  }));
  if (links.some(({ link }) => link === 'Connecting' || link === 'Online'))
    return busy(`Opening ${app.name}…`);
  const away = links.filter(({ link }) => link === 'Unreached');
  return away.length === 0
    ? {
        title: `${names.format(links.map(({ name }) => name))} is stopped`,
        line: `Start it on the Computers page, and ${app.name} opens here.`,
        isBusy: false,
        next: null,
      }
    : {
        title: `Can’t reach ${names.format(away.map(({ name }) => name))}`,
        line: `It may be asleep or without internet. ${app.name} opens when it’s back.`,
        isBusy: false,
        next: null,
      };
};

const whileShown = (seen: Seen, why: string | null): News | null => {
  const { app, connections } = seen.props;
  const next = choices(seen).length > 1 ? 'choose another' : null;
  const computer = computerShown(seen);
  if (computer === null || !isChoice(seen, computer.computerId))
    return {
      title: `${app.name} doesn’t run on ${computer?.name ?? 'that Computer'} any more`,
      line: 'It runs on another one of your Computers.',
      isBusy: false,
      next: 'choose another',
    };
  const { name } = computer;
  const link = linkTo(connections, computer);
  if (link === 'Stopped')
    return {
      title: `${name} is stopped`,
      line: `Start it on the Computers page, and ${app.name} opens here.`,
      isBusy: false,
      next,
    };
  if (why !== null)
    return {
      title: `Couldn’t show ${app.name}`,
      line: why,
      isBusy: false,
      next: 'try again',
    };
  if (versionShown(seen) !== null) return null;
  if (link === 'Unreached')
    return {
      title: `Can’t reach ${name}`,
      line: `It may be asleep or without internet. ${app.name} opens when it’s back.`,
      isBusy: false,
      next,
    };
  if (link === 'Connecting') return busy(`Connecting to ${name}…`);
  const status = appHere(seen)?.status;
  switch (status?._tag) {
    case 'Crashed':
      return {
        title: `${app.name} crashed on ${name}`,
        line: status.why,
        isBusy: false,
        next,
      };
    case 'Outdated':
      return {
        title: `${app.name} can’t run on ${name}`,
        line: status.why,
        isBusy: false,
        next,
      };
    case 'Downloading':
      return busy(`Downloading ${app.name} to ${name}…`);
    default:
      return busy(`Starting ${app.name} on ${name}…`);
  }
};

export const news = (seen: Seen): News | null => {
  const { state, props } = seen;
  if (state._tag === 'Recalling') return busy(`Opening ${props.app.name}…`);
  if (choices(seen).length === 0)
    return {
      title: `${props.app.name} isn’t running anywhere`,
      line: 'It’s one of your Apps, but no Computer runs it.',
      isBusy: false,
      next: 'choose where',
    };
  switch (state._tag) {
    case 'Waiting':
      return whileWaiting(seen);
    case 'Shown':
      return whileShown(seen, state.why);
  }
};
