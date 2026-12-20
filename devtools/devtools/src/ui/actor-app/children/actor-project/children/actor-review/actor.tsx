import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { ChangedFiles } from '../../../../../replica/index.js';
import { routes } from '../../../../../routes.js';
import { Diff, DiffView } from './children/actor-diff/index.js';
import {
  Tree,
  TreeProgressView,
  TreeView,
} from './children/actor-tree/index.js';
import { ReviewShape } from './shape.js';
import {
  changesIn,
  nextFileOf,
  nextFolderOf,
  previousFileOf,
  previousFolderOf,
  treeOf,
} from './shared/index.js';
import { Body } from './view/index.js';

export const Review = ReviewShape.build({
  init: () => ({ model: { opened: null } }),
  on: {
    FileOpened: ({ path }) => ({ model: { opened: { kind: 'file', path } } }),
    ReviewOpened: ({ path }) => ({
      model: { opened: { kind: 'folder', path } },
    }),
    NextAsked: (_, { model, data }) => {
      const root = treeOf(changesIn(data.files.value));
      const opened = model.opened;
      const path =
        opened?.kind === 'folder'
          ? nextFolderOf(root, opened.path)
          : nextFileOf(root.changed, opened?.path ?? null);
      return path === null
        ? {}
        : { model: { opened: { kind: opened?.kind ?? 'file', path } } };
    },
    PreviousAsked: (_, { model, data }) => {
      const root = treeOf(changesIn(data.files.value));
      const opened = model.opened;
      if (opened === null) return {};
      const path =
        opened.kind === 'folder'
          ? previousFolderOf(root, opened.path)
          : previousFileOf(root.changed, opened.path);
      return path === null ? {} : { model: { opened: { ...opened, path } } };
    },
    DiffClosed: () => ({ model: { opened: null } }),
    Closed: (_, { props }) => ({
      command: Router.push(routes.Project({ id: props.project })),
    }),
  },
  data: {
    files: ChangedFiles.read(({ props }) => ({
      project: props.project,
      source: props.source,
    })),
  },
  children: {
    tree: Actor.child(Tree, {
      props: ({ props, model }) => ({
        project: props.project,
        source: props.source,
        opened: model.opened?.path ?? null,
      }),
      emits: {
        FileChosen: ({ path }) => ({ _tag: 'FileOpened', path }),
        ReviewChosen: ({ path }) => ({ _tag: 'ReviewOpened', path }),
      },
    }),
    diff: Actor.child(Diff, {
      while: ({ props, model }) =>
        props.source !== null && model.opened !== null,
      key: ({ model }) => `${model.opened?.kind}:${model.opened?.path}`,
      props: ({ props, model }) => ({
        project: props.project,
        source: props.source,
        kind: model.opened?.kind ?? 'file',
        path: model.opened?.path ?? '',
      }),
      emits: {
        Next: () => ({ _tag: 'NextAsked' }),
        Previous: () => ({ _tag: 'PreviousAsked' }),
        Closed: () => ({ _tag: 'DiffClosed' }),
      },
    }),
  },
});

export const ReviewView = View.make(Review, (self) => (
  <Body
    {...self}
    tree={<TreeView instance={self.children.tree} />}
    progress={<TreeProgressView instance={self.children.tree} />}
    diff={
      self.children.diff === undefined ? null : (
        <DiffView key={self.children.diff.key} instance={self.children.diff} />
      )
    }
  />
));
