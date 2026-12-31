import type { InstanceOf } from '@kestack/kabuki/types';
import type { AppsSeen, AppsShape, Installed, Wanted } from '../shape.ts';

type Instance = InstanceOf<typeof AppsShape>;
type Model = Instance['model'];
type Seen = AppsSeen['apps'][number];

export const isToRun = (wanted: ReadonlyArray<Wanted>, id: string) =>
  wanted.some((app) => app.id === id && app.state === 'Running');

const serverOf = (
  { id, from }: Wanted,
  { built }: Pick<Model, 'built'>,
): { readonly url: string | null; readonly sha256: string } | null => {
  if (from._tag === 'Release') return from.server;
  const current = built[id]?.current ?? null;
  return current === null ? null : { url: null, sha256: current.serverSha256 };
};

export const runnable = (model: Model) =>
  model.wanted.flatMap((app) => {
    const server = serverOf(app, model);
    return app.state === 'Running' &&
      !model.deleting.includes(app.id) &&
      server !== null
      ? [{ id: app.id, server }]
      : [];
  });

export const localApps = ({ wanted }: Model) =>
  wanted.flatMap(({ id, from }) =>
    from._tag === 'Folder' ? [{ id, folder: from.folder }] : [],
  );

export const leftBehind = ({
  wanted,
  withData,
}: Pick<Model, 'wanted' | 'withData'>) =>
  withData.filter((id) => !wanted.some((app) => app.id === id));

const seenStatus = (app: Wanted, model: Model): Seen['status'] => {
  if (app.state === 'Stopped') return { _tag: 'Stopped' };
  const server = serverOf(app, model);
  if (server === null)
    return model.built[app.id]?.building === null
      ? { _tag: 'NotBuilt' }
      : { _tag: 'Building' };
  const status = model.statuses[app.id];
  const failed = model.notDownloaded[app.id];
  const problem = failed?.sha256 === server.sha256 ? failed.why : null;
  switch (status?._tag) {
    case undefined:
      return problem === null
        ? { _tag: 'Downloading' }
        : { _tag: 'NotDownloaded', why: problem };
    case 'Crashed':
      return { _tag: 'Crashed', why: status.why };
    case 'Starting':
      return { _tag: 'Starting' };
    case 'Running':
      return status.sha256 === server.sha256
        ? { _tag: 'Running', start: status.start, tools: status.tools }
        : {
            _tag: 'Updating',
            start: status.start,
            tools: status.tools,
            problem,
          };
  }
};

const NEVER_BUILT = {
  current: null,
  buildsWith: null,
  problem: null,
  history: [],
  building: null,
};

const seen = (app: Wanted, model: Model): Seen => {
  const status = model.statuses[app.id];
  return {
    id: app.id,
    serverSha256:
      app.state === 'Running' && status !== undefined
        ? status.sha256
        : (serverOf(app, model)?.sha256 ?? null),
    status: seenStatus(app, model),
    local:
      app.from._tag === 'Folder'
        ? {
            folder: app.from.folder,
            ...(model.built[app.id] ?? NEVER_BUILT),
          }
        : null,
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

export const unkept = (
  model: Pick<Model, 'wanted' | 'statuses' | 'onDisk' | 'built'>,
) =>
  model.onDisk.filter(({ id, sha256 }) => {
    const app = model.wanted.find((one) => one.id === id);
    if (app === undefined) return true;
    const server = serverOf(app, model);
    const status = model.statuses[id];
    return (
      server !== null &&
      sha256 !== server.sha256 &&
      status?._tag === 'Running' &&
      status.sha256 === server.sha256
    );
  });
