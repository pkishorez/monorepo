import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  AppComputer,
  KeptFile,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { appServer, keptFiles } from '../../../../../shared/index.ts';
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
    server: appServer(seen.props.connections, computer, seen.props.app),
  }));

export const filesKept = (seen: Seen): ReadonlyArray<KeptFile> =>
  keptFiles(seen, {
    app: seen.props.app.id,
    downloads: seen.props.downloads,
  });

export const failure = ({ state, props }: Seen) =>
  state._tag === 'Failed' && state.sha256 === props.app.ui.sha256
    ? state.why
    : null;

export const frameFiles = (seen: Seen) => {
  const { sha256 } = seen.props.app.ui;
  return choices(seen).length === 0 || failure(seen) !== null ? [] : [sha256];
};

export const frameElement = (id: string) => `connect-app-${id}`;

export const isFrameShown = ({ state, props }: Seen) =>
  state._tag === 'Shown' && state.sha256 === props.app.ui.sha256;

export const fullScreenApp = (seen: Seen) =>
  seen.state._tag === 'Shown' && seen.state.isFullScreen && isFrameShown(seen)
    ? seen.props.app.id
    : null;
