import { View } from '@kestack/kabuki/react';
import { sourceKeyOf } from '../../../../../../../../server/rpc/contract/index.js';
import {
  ChangedFiles,
  ChosenReviewOptions,
  OpenFolders,
  ReviewFolders,
  ReviewOptions,
  ReviewedFiles,
} from '../../../../../../../replica/index.js';
import { changesIn, folderAtPath, marked, treeOf } from '../../shared/index.js';
import { TreeShape } from './shape.js';
import {
  OPTIONS,
  filesIn,
  levelStepIn,
  marksOf,
  optionsOf,
} from './shared/index.js';
import { Body, Progress } from './view/index.js';

const keysOf = (props: {
  readonly project: string;
  readonly source: Parameters<typeof sourceKeyOf>[0] | null;
}) => ({
  project: props.project,
  source: props.source === null ? '' : sourceKeyOf(props.source),
});

export const Tree = TreeShape.build({
  init: () => ({
    model: { filter: '', selected: null },
  }),
  on: {
    FolderToggled: ({ path, open }, { props }) => ({
      model: { selected: path },
      command: ReviewFolders.upsert(keysOf(props), [{ path, open }]),
    }),
    FileChosen: ({ path }) => ({
      model: { selected: path },
      emit: { _tag: 'FileChosen', path },
    }),
    ReviewChosen: ({ path }) => ({
      model: { selected: path },
      emit: { _tag: 'ReviewChosen', path },
    }),
    FileHovered: ({ path }) => ({ emit: { _tag: 'FileHovered', path } }),
    FolderOpenedByLevel: ({ path }, self) => ({
      model: { selected: path },
      command: ReviewFolders.upsert(
        keysOf(self.props),
        levelStepIn(self, path),
      ),
    }),
    Marked: ({ path, reviewed }, self) =>
      reviewed && path === self.props.active
        ? { emit: { _tag: 'Viewed', path } }
        : {
            command: marked(
              self.props.project,
              self.props.source,
              filesIn(self),
              marksOf(self),
              folderAtPath(treeOf(changesIn(self.data.files.value)), path)
                ?.changed ?? [path],
              reviewed,
            ),
          },
    FilterChanged: ({ filter }) => ({ model: { filter } }),
    HideReviewedChosen: ({ hidden }, self) => ({
      command: ReviewOptions.upsert([
        { ...optionsOf(self), id: OPTIONS, hideReviewed: hidden },
      ]),
    }),
    UnchangedChosen: ({ unchanged }, self) => ({
      command: ReviewOptions.upsert([
        { ...optionsOf(self), id: OPTIONS, unchanged },
      ]),
    }),
  },
  data: {
    files: ChangedFiles.read(({ props }) => ({
      project: props.project,
      source: props.source,
    })),
    marks: ReviewedFiles.read(({ props }) => keysOf(props)),
    folders: OpenFolders.read(({ props }) => keysOf(props)),
    options: ChosenReviewOptions.read(() => ({})),
  },
});

export const TreeView = View.make(Tree, (self) => <Body {...self} />);

export const TreeProgressView = View.make(Tree, (self) => (
  <Progress {...self} />
));
