import {
  checkNeeds,
  needsMessage,
  PROVIDED_TO_APPS,
} from '@kestack/connect-contracts/compatibility';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppsSeen, AppsShape, Installed, Wanted } from '../shape.ts';

type Model = InstanceOf<typeof AppsShape>['model'];
type Seen = AppsSeen['apps'][number];

export const misfitOf = ({ id, manifest }: Wanted) => {
  const misfit = checkNeeds(manifest.needs, PROVIDED_TO_APPS).find(
    ({ compatibility }) => compatibility !== 'compatible',
  );
  return misfit === undefined ? null : needsMessage(id, 'This Connect', misfit);
};

export const runnable = ({ wanted, deleting }: Model) =>
  wanted.filter((app) => misfitOf(app) === null && !deleting.includes(app.id));

export const leftBehind = ({
  wanted,
  withData,
}: Pick<Model, 'wanted' | 'withData'>) =>
  withData.filter((id) => !wanted.some((app) => app.id === id));

const seen = (app: Wanted, { statuses }: Model): Seen => {
  const why = misfitOf(app);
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

export const appsSeen = (model: Model): AppsSeen => ({
  apps: model.wanted.map((app) => seen(app, model)),
  leftBehind: leftBehind(model),
});

export const installedKey = ({ id, version }: Installed) => `${id}/${version}`;

export const unkept = ({
  wanted,
  wantedHeard,
  statuses,
  onDisk,
}: Pick<Model, 'wanted' | 'wantedHeard' | 'statuses' | 'onDisk'>) =>
  onDisk.filter(({ id, version }) => {
    if (!wantedHeard) return false;
    const app = wanted.find((one) => one.id === id);
    if (app === undefined) return true;
    const status = statuses[id];
    return (
      version !== app.version &&
      status?._tag === 'Running' &&
      status.version === app.version
    );
  });

export const waitAfter = ({ again, longest }: Model['pace'], tries: number) =>
  tries === 0 ? 0 : Math.min(again * 2 ** (tries - 1), longest);
