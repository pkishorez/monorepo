import type { InstanceOf } from '@kestack/kabuki/types';
import { sourceKeyOf } from '../../../../../../../server/rpc/contract/index.js';
import type { Opened, ReviewShape } from '../shape.js';
import { firstSectionOf, pinnedOf, revealed } from './follow.js';
import { changesIn, marksIn, progressIn, valueOf } from './read.js';
import { treeOf } from './tree.js';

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
  section: firstSectionOf(
    rootIn(seen),
    path,
    progressIn(
      changesIn(seen.data.files.value).files,
      marksIn(seen.data.marks.value),
    ).states,
  ),
});

export const openedTo = (seen: Seen, opened: Opened | null) => ({
  model: { opened },
  command: revealed(
    seen.props.project,
    seen.props.source,
    rootIn(seen),
    activeOf(opened),
  ),
});
