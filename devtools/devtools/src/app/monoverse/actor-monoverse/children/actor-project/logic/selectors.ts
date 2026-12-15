import type { InstanceOf } from '@kestack/kabuki/types';

import { rootRelative } from '../../../../server/rpc/contract/index.js';
import {
  analysedOf,
  comparedOf,
  contentsOf,
  findingsIn,
  graphOf,
  hasStories,
  steppedThrough,
  type ProjectShape,
} from './shared/index.js';

type Data = InstanceOf<typeof ProjectShape>;
type Asking = Pick<Data, 'model' | 'props'>;

export const analysisArgs = ({ model, props }: Asking) => ({
  root: model.root,
  branch: props.branch,
});

export const branchesArgs = ({ model }: Asking) => ({ root: model.root });

export const changesArgs = ({ model, props }: Asking) => ({
  root: model.root,
  branch: props.branch,
  base: props.base,
});

export const packageArgs = ({ model, props }: Asking) =>
  props.package === null
    ? null
    : { root: model.root, branch: props.branch, path: props.package };

export const showsFile = (data: Data) =>
  data.props.file !== null &&
  !data.props.shots &&
  data.props.mode !== 'explore' &&
  analysedOf(data) !== null;

export const fileInput = ({ model }: Data) => ({ root: model.root });

export const fileProps = (data: Data) => {
  const { props } = data;
  const path = props.file ?? '';
  const files = steppedThrough(data);
  const at = files.indexOf(path);
  const compared = comparedOf(data);
  const status =
    compared.value?.files.find((file) => file.path === path)?.status ?? null;
  const graph = graphOf(data);
  return {
    branch: props.branch,
    path,
    changes: props.mode === 'changes',
    looking: compared.value === null && compared.waiting,
    since:
      props.mode !== 'changes' ||
      status === null ||
      compared.value?.base == null
        ? null
        : { base: compared.value.base, deleted: status === 'deleted' },
    position: at === -1 ? null : { at: at + 1, of: files.length },
    problems:
      graph === null
        ? []
        : findingsIn(graph, path).problems.map(({ message }) => message),
  };
};

export const showsShots = (data: Data) => data.props.shots && hasStories(data);

export const shotsKey = ({ props }: Data) =>
  JSON.stringify([props.branch, props.package]);

export const shotsInput = (data: Data) => {
  const { model, props } = data;
  const path = props.package ?? '.';
  return {
    root: model.root,
    branch: props.branch,
    path,
    name:
      analysedOf(data)?.workspace.packages.find(
        (one) => rootRelative(one.path) === contentsOf(data)?.path,
      )?.name ?? path,
  };
};
