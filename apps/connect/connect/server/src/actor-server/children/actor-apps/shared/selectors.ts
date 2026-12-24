import {
  checkNeeds,
  needsMessage,
  PROVIDED_TO_APPS,
} from '@kestack/connect-contracts/compatibility';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppsSeen, AppsShape, Installed, Wanted } from '../shape.ts';

type Instance = InstanceOf<typeof AppsShape>;
type Model = Instance['model'];
type Seen = AppsSeen['apps'][number];

export const misfit = ({ id, needs }: Wanted) => {
  const misfit = checkNeeds(needs, PROVIDED_TO_APPS).find(
    ({ compatibility }) => compatibility !== 'compatible',
  );
  return misfit === undefined ? null : needsMessage(id, 'This Connect', misfit);
};

export const isToRun = (wanted: ReadonlyArray<Wanted>, id: string) =>
  wanted.some((app) => app.id === id && app.state === 'Running');

export const runnable = ({ wanted, deleting }: Model) =>
  wanted.filter(
    (app) =>
      app.state === 'Running' &&
      misfit(app) === null &&
      !deleting.includes(app.id),
  );

export const leftBehind = ({
  wanted,
  withData,
}: Pick<Model, 'wanted' | 'withData'>) =>
  withData.filter((id) => !wanted.some((app) => app.id === id));

const seen = (app: Wanted, { statuses }: Model): Seen => {
  if (app.state === 'Stopped')
    return { id: app.id, version: app.version, status: { _tag: 'Stopped' } };
  const why = misfit(app);
  if (why !== null)
    return {
      id: app.id,
      version: app.version,
      status: { _tag: 'Outdated', why },
    };
  const status = statuses[app.id];
  if (status === undefined)
    return {
      id: app.id,
      version: app.version,
      status: { _tag: 'Downloading' },
    };
  switch (status._tag) {
    case 'Crashed':
      return {
        id: app.id,
        version: status.version,
        status: { _tag: 'Crashed', why: status.why },
      };
    case 'Starting':
      return {
        id: app.id,
        version: status.version,
        status: { _tag: 'Starting' },
      };
    case 'Running':
      return {
        id: app.id,
        version: status.version,
        status:
          status.version === app.version
            ? { _tag: 'Running', start: status.start }
            : { _tag: 'Updating', to: app.version, start: status.start },
      };
  }
};

export const appsSeen = ({
  model,
  state,
}: Pick<Instance, 'model' | 'state'>): AppsSeen => ({
  apps: model.wanted.map((app) => seen(app, model)),
  leftBehind: state._tag === 'Watching' ? leftBehind(model) : [],
});

export const installedKey = ({ id, version }: Installed) => `${id}/${version}`;

export const unkept = ({
  wanted,
  statuses,
  onDisk,
}: Pick<Model, 'wanted' | 'statuses' | 'onDisk'>) =>
  onDisk.filter(({ id, version }) => {
    const app = wanted.find((one) => one.id === id);
    if (app === undefined) return true;
    const status = statuses[id];
    return (
      version !== app.version &&
      status?._tag === 'Running' &&
      status.version === app.version
    );
  });
