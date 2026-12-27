import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppsSeen, AppsShape, Installed, Wanted } from '../shape.ts';

type Instance = InstanceOf<typeof AppsShape>;
type Model = Instance['model'];
type Seen = AppsSeen['apps'][number];

export const isToRun = (wanted: ReadonlyArray<Wanted>, id: string) =>
  wanted.some((app) => app.id === id && app.state === 'Running');

export const runnable = ({ wanted, deleting }: Model) =>
  wanted.filter((app) => app.state === 'Running' && !deleting.includes(app.id));

export const leftBehind = ({
  wanted,
  withData,
}: Pick<Model, 'wanted' | 'withData'>) =>
  withData.filter((id) => !wanted.some((app) => app.id === id));

const seenStatus = (
  { state, server }: Wanted,
  status: Model['statuses'][string] | undefined,
): Seen['status'] => {
  if (state === 'Stopped') return { _tag: 'Stopped' };
  switch (status?._tag) {
    case undefined:
      return { _tag: 'Downloading' };
    case 'Crashed':
      return { _tag: 'Crashed', why: status.why };
    case 'Starting':
      return { _tag: 'Starting' };
    case 'Running':
      return {
        _tag: status.sha256 === server.sha256 ? 'Running' : 'Updating',
        start: status.start,
        tools: status.tools,
      };
  }
};

const seen = (app: Wanted, { statuses }: Model): Seen => {
  const status = statuses[app.id];
  return {
    id: app.id,
    serverSha256:
      app.state === 'Running' && status !== undefined
        ? status.sha256
        : app.server.sha256,
    status: seenStatus(app, status),
  };
};

export const appsSeen = ({
  model,
  state,
}: Pick<Instance, 'model' | 'state'>): AppsSeen => ({
  apps: model.wanted.map((app) => seen(app, model)),
  leftBehind: state._tag === 'Watching' ? leftBehind(model) : [],
});

export const installedKey = ({ id, sha256 }: Installed) => `${id}/${sha256}`;

export const unkept = ({
  wanted,
  statuses,
  onDisk,
}: Pick<Model, 'wanted' | 'statuses' | 'onDisk'>) =>
  onDisk.filter(({ id, sha256 }) => {
    const app = wanted.find((one) => one.id === id);
    if (app === undefined) return true;
    const status = statuses[id];
    return (
      sha256 !== app.server.sha256 &&
      status?._tag === 'Running' &&
      status.sha256 === app.server.sha256
    );
  });
