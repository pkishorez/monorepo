import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  AppComputer,
  KeptFile,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { uiPath } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import {
  appOn,
  appServer,
  keptFiles,
  linkTo,
} from '../../../../../shared/index.ts';
import { runningOn } from '../../../shared/index.ts';
import type { OpenAppShape } from '../shape.ts';

type Instance = InstanceOf<typeof OpenAppShape>;

type Seen = Pick<Instance, 'state' | 'props'> & {
  readonly data?: Partial<Instance['data']>;
};

const choices = (seen: Seen) => runningOn(seen, seen.props.app.id);

export const hasComputer = (seen: Seen, computerId: string) =>
  choices(seen).some((computer) => computer.computerId === computerId);

export const appComputers = (seen: Seen): ReadonlyArray<AppComputer> =>
  choices(seen).map((computer) => ({
    computerId: computer.computerId,
    name: computer.name,
    server: appServer(seen.props.connections, computer, {
      id: seen.props.app.id,
      serverSha256: seen.props.app.released?.serverSha256 ?? null,
    }),
  }));

export const filesKept = (seen: Seen): ReadonlyArray<KeptFile> =>
  keptFiles(seen, {
    app: seen.props.app.id,
    downloads: seen.props.downloads,
  });

const localUi = (seen: Seen) => {
  const { app, connections } = seen.props;
  for (const { computerId, status } of choices(seen)) {
    const current = appOn(connections, computerId, app.id)?.local?.current;
    if (current === undefined || current === null) continue;
    const { uiSha256: sha256 } = current;
    const address = status._tag === 'Online' ? status.address : '';
    return { url: `${address}${uiPath(app.id, sha256)}`, sha256 };
  }
  return null;
};

export const appUi = (seen: Seen) =>
  seen.props.app.released?.ui ?? localUi(seen);

export const buildAt = (seen: Seen) => {
  for (const { status } of choices(seen))
    if (status._tag === 'Online')
      return {
        address: status.address,
        key: status.key,
        app: seen.props.app.id,
      };
  return null;
};

export const isUnbuilt = (seen: Seen) => appUi(seen) === null;

export const isAway = (seen: Seen) =>
  choices(seen).every((computer) =>
    ['Unreached', 'Stopped'].includes(linkTo(seen.props.connections, computer)),
  );

export const failure = (seen: Seen) =>
  seen.state._tag === 'Failed' && seen.state.sha256 === appUi(seen)?.sha256
    ? seen.state.why
    : null;

export const frameFiles = (seen: Seen) => {
  const ui = appUi(seen);
  return choices(seen).length === 0 || ui === null || failure(seen) !== null
    ? []
    : [ui.sha256];
};

export const frameElement = (id: string) => `connect-app-${id}`;

export const isFrameShown = (seen: Seen) =>
  seen.state._tag === 'Shown' && seen.state.sha256 === appUi(seen)?.sha256;

export const fullScreenApp = (seen: Seen) =>
  seen.state._tag === 'Shown' && seen.state.isFullScreen && isFrameShown(seen)
    ? seen.props.app.id
    : null;
