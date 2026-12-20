import { View } from '@kestack/kabuki/react';
import {
  ChangedFiles,
  Patch,
  ReviewedFiles,
} from '../../../../../../../replica/index.js';
import { sourceKeyOf } from '../../../../../../../../server/rpc/contract/index.js';
import { marked } from '../../shared/index.js';
import { DiffShape } from './shape.js';
import {
  filesIn,
  marksOf,
  openIn,
  sectionAfter,
  unreviewedAfter,
} from './shared/index.js';
import { Body } from './view/index.js';

export const Diff = DiffShape.build({
  init: () => ({ model: { open: null, picked: false } }),
  on: {
    SectionToggled: ({ path }, self) => ({
      model: { open: openIn(self) === path ? null : path, picked: true },
    }),
    Marked: ({ paths, reviewed }, self) => ({
      command: marked(
        self.props.project,
        self.props.source,
        filesIn(self),
        marksOf(self),
        paths,
        reviewed,
      ),
    }),
    ViewedNext: (_, self) => {
      const open = openIn(self);
      const command =
        open === null
          ? []
          : marked(
              self.props.project,
              self.props.source,
              filesIn(self),
              marksOf(self),
              [open],
              true,
            );
      const next = self.props.kind === 'folder' ? unreviewedAfter(self) : null;
      return next === null
        ? { command, emit: { _tag: 'Next' } }
        : { command, model: { open: next, picked: true } };
    },
    NextAsked: (_, self) => {
      if (self.props.kind === 'file') return { emit: { _tag: 'Next' } };
      const next = sectionAfter(self, 1);
      return next === null ? {} : { model: { open: next, picked: true } };
    },
    PreviousAsked: (_, self) => {
      if (self.props.kind === 'file') return { emit: { _tag: 'Previous' } };
      const previous = sectionAfter(self, -1);
      return previous === null
        ? {}
        : { model: { open: previous, picked: true } };
    },
    Closed: () => ({ emit: { _tag: 'Closed' } }),
  },
  data: {
    files: ChangedFiles.read(({ props }) => ({
      project: props.project,
      source: props.source,
    })),
    marks: ReviewedFiles.read(({ props }) => ({
      project: props.project,
      source: props.source === null ? '' : sourceKeyOf(props.source),
    })),
    patch: Patch.read(({ props }) => ({
      project: props.project,
      source: props.source,
      path: props.path,
    })),
  },
});

export const DiffView = View.make(Diff, (self) => <Body {...self} />);
