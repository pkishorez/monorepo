import { View } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { marksOf } from '../../../../../../server/rpc/contract/index.js';
import {
  ChangedFiles,
  Patch,
  ReviewedFiles,
  SetReviewed,
} from '../../../../../replica/index.js';
import { routes } from '../../../../../routes.js';
import { ReviewShape } from './shape.js';
import {
  filesOf,
  marksIn,
  nextFolderOf,
  nextOf,
  openedFolderOf,
  previousFolderOf,
  previousOf,
  sourceKeyIn,
} from './shared/index.js';
import { Body } from './view/index.js';

type Self = InstanceOf<typeof ReviewShape>;

const mark = (self: Self, paths: ReadonlyArray<string>, reviewed: boolean) =>
  self.props.source === null
    ? []
    : [
        SetReviewed.run({
          project: self.props.project,
          source: sourceKeyIn(self),
          marks: marksOf(filesOf(self), marksIn(self), paths, reviewed),
        }),
      ];

export const Review = ReviewShape.build({
  init: () => ({
    model: { opened: null, closed: [], toggled: [], shown: 'all' },
  }),
  on: {
    FolderToggled: ({ path }, { model }) => ({
      model: {
        closed: model.closed.includes(path)
          ? model.closed.filter((one) => one !== path)
          : [...model.closed, path],
      },
    }),
    FileOpened: ({ path }) => ({ model: { opened: path, toggled: [] } }),
    FolderDiffOpened: ({ path }) => ({ model: { opened: path, toggled: [] } }),
    SectionToggled: ({ path }, { model }) => ({
      model: {
        toggled: model.toggled.includes(path)
          ? model.toggled.filter((one) => one !== path)
          : [...model.toggled, path],
      },
    }),
    DiffClosed: () => ({ model: { opened: null } }),
    Marked: ({ paths, reviewed }, self) => ({
      command: mark(self, paths, reviewed),
    }),
    ReviewedNext: (_, self) => {
      const opened = self.model.opened;
      if (opened === null) return {};
      const folder = openedFolderOf(self);
      return folder === undefined
        ? {
            model: { opened: nextOf(self) },
            command: mark(self, [opened], true),
          }
        : {
            model: { opened: nextFolderOf(self), toggled: [] },
            command: mark(self, folder.paths, true),
          };
    },
    PreviousAsked: (_, self) => ({
      model: {
        opened:
          (openedFolderOf(self) === undefined
            ? previousOf(self)
            : previousFolderOf(self)) ?? self.model.opened,
        toggled: [],
      },
    }),
    ShownChosen: ({ shown }) => ({ model: { shown } }),
    Closed: (_, { props }) => ({
      command: Router.push(routes.Project({ id: props.project })),
    }),
  },
  data: {
    files: ChangedFiles.read(({ props }) => ({
      project: props.project,
      source: props.source,
    })),
    marks: ReviewedFiles.read((self) => ({
      project: self.props.project,
      source: sourceKeyIn(self),
    })),
    patch: Patch.read(({ props, model }) => ({
      project: props.project,
      source: props.source,
      path: model.opened,
    })),
  },
});

export const ReviewView = View.make(Review, (self) => <Body {...self} />);
