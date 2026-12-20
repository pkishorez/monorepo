import type { InstanceOf } from '@kestack/kabuki/types';
import { sourceKeyOf } from '../../../../../../../server/rpc/contract/index.js';
import type { Opened, ReviewShape } from '../shape.js';
import {
  firstSectionOf,
  pinnedOf,
  revealed,
  unreviewedAfterOf,
} from './follow.js';
import { marked } from './mark.js';
import { changesIn, marksIn, progressIn, valueOf } from './read.js';
import { folderAtPath, nextFileOf, nextFolderOf, treeOf } from './tree.js';

type Seen = Pick<InstanceOf<typeof ReviewShape>, 'data' | 'props'>;

export const keysOf = ({ props }: Pick<Seen, 'props'>) => ({
  project: props.project,
  source: props.source === null ? '' : sourceKeyOf(props.source),
});

export const rootIn = ({ data }: Pick<Seen, 'data'>) =>
  treeOf(changesIn(data.files.value));

export const pinnedIn = ({ props, data }: Seen) =>
  pinnedOf(props.source, valueOf(data.files.value));

export const activeOf = (opened: Opened | null) =>
  opened === null
    ? null
    : opened._tag === 'FolderReview'
      ? opened.section
      : opened.path;

export const folderReviewOf = (seen: Seen, path: string): Opened => ({
  _tag: 'FolderReview',
  path,
  section: firstSectionOf(rootIn(seen), path, statesIn(seen)),
});

const statesIn = ({ data }: Pick<Seen, 'data'>) =>
  progressIn(changesIn(data.files.value).files, marksIn(data.marks.value))
    .states;

export const afterViewed = (
  seen: Seen,
  opened: Opened | null,
  path: string,
): Opened | null => {
  const root = rootIn(seen);
  if (opened?._tag === 'FolderReview') {
    const section = unreviewedAfterOf(
      folderAtPath(root, opened.path)?.changed ?? [],
      statesIn(seen),
      path,
    );
    if (section !== null) return { ...opened, section };
    const folder = nextFolderOf(root, opened.path);
    return folder === null ? opened : folderReviewOf(seen, folder);
  }
  if (opened?._tag === 'Diff' && opened.path === path) {
    const next = nextFileOf(root.changed, path);
    return next === null ? opened : { _tag: 'Diff', path: next };
  }
  return opened;
};

export const viewed = (seen: Seen, opened: Opened | null, path: string) => {
  const moved = openedTo(seen, afterViewed(seen, opened, path));
  return {
    model: moved.model,
    command: [
      ...marked(
        seen.props.project,
        seen.props.source,
        changesIn(seen.data.files.value).files,
        marksIn(seen.data.marks.value),
        [path],
        true,
      ),
      ...moved.command,
    ],
  };
};

export const openedTo = (seen: Seen, opened: Opened | null) => ({
  model: { opened },
  command: revealed(
    seen.props.project,
    seen.props.source,
    rootIn(seen),
    activeOf(opened),
  ),
});
