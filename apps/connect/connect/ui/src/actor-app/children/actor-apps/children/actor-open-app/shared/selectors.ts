import type { InstanceOf } from '@kestack/kabuki/types';
import type { OpenAppShape } from '../shape.ts';

type Instance = InstanceOf<typeof OpenAppShape>;

interface Seen {
  readonly model: Instance['model'];
  readonly props: Instance['props'];
  readonly data?:
    | {
        readonly apps?: { readonly value: Instance['data']['apps']['value'] };
      }
    | undefined;
}

export const shownComputer = ({ model, props }: Seen) =>
  props.computers.find(({ computerId }) => computerId === model.computerId) ??
  props.computers[0] ?? { computerId: '', name: '', address: '', key: '' };

const appHere = (seen: Seen) => {
  const read = seen.data?.apps?.value;
  const apps =
    read === undefined || read._tag === 'Pending' ? null : read.value;
  return apps?.apps.find(({ id }) => id === seen.model.id) ?? null;
};

export const shownApp = (seen: Seen) => {
  const app = appHere(seen);
  if (
    app === null ||
    (app.status._tag !== 'Running' && app.status._tag !== 'Updating')
  )
    return null;
  const { computerId, address, key } = shownComputer(seen);
  return {
    id: seen.model.id,
    name: seen.props.name,
    version: app.version,
    computerId,
    address,
    key,
  };
};

export const frameKeys = (seen: Seen) => {
  const shown = shownApp(seen);
  return shown === null ? [] : [`${shown.computerId}@${shown.version}`];
};

export const frameElement = (id: string) => `connect-app-${id}`;

export const waitingLine = (seen: Seen) => {
  if (seen.model.why !== null) return `Couldn’t show it: ${seen.model.why}`;
  const { name } = shownComputer(seen);
  const app = appHere(seen);
  if (app === null) return `${seen.props.name} is not on ${name} yet.`;
  switch (app.status._tag) {
    case 'Downloading':
      return `Downloading ${seen.props.name} ${app.version} to ${name}…`;
    case 'Starting':
      return `Starting ${seen.props.name} on ${name}…`;
    case 'Crashed':
      return `${seen.props.name} crashed on ${name}: ${app.status.why}`;
    case 'Outdated':
      return `${seen.props.name} can’t run on ${name}: ${app.status.why}`;
    case 'Running':
    case 'Updating':
      return null;
  }
};

export const computerChoices = ({ props }: Seen) =>
  props.computers.map(({ computerId, name }) => ({ computerId, name }));
