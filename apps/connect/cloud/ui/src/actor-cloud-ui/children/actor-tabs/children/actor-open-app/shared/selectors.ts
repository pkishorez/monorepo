import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  AppComputer,
  KeptFile,
} from '@kestack/connect-contracts/cloud-ui/for-app-ui';
import { appServer, keptFiles } from '../../../../../shared/index.ts';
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
  readonly next: 'choose where' | 'try again' | null;
}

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
    account: seen.props.account.id,
    app: seen.props.app.id,
    downloads: seen.props.downloads,
  });

export const frameVersions = (seen: Seen) => {
  const { state, props } = seen;
  const { version } = props.app;
  const hasFailed = state._tag === 'Failed' && state.version === version;
  return choices(seen).length === 0 || hasFailed ? [] : [version];
};

export const frameElement = (id: string) => `connect-app-${id}`;

export const news = (seen: Seen): News | null => {
  const { state, props } = seen;
  const { name, version } = props.app;
  if (choices(seen).length === 0)
    return {
      title: `${name} isn’t running anywhere`,
      line: 'It’s one of your Apps, but no Computer runs it.',
      isBusy: false,
      next: 'choose where',
    };
  if (state._tag === 'Shown' && state.version === version) return null;
  if (state._tag === 'Failed' && state.version === version)
    return {
      title: `Couldn’t show ${name}`,
      line: state.why,
      isBusy: false,
      next: 'try again',
    };
  return { title: `Opening ${name}…`, line: '', isBusy: true, next: null };
};

export const fullScreenApp = (seen: Seen) =>
  seen.state._tag === 'Shown' && seen.state.isFullScreen && news(seen) === null
    ? seen.props.app.id
    : null;
