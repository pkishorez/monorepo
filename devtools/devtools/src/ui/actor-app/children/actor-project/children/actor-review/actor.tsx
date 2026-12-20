import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import {
  ChangedFiles,
  Contents as ContentsData,
  Patch,
} from '../../../../../replica/index.js';
import { routes } from '../../../../../routes.js';
import { Contents, ContentsView } from './children/actor-contents/index.js';
import { Diff, DiffView } from './children/actor-diff/index.js';
import {
  Tree,
  TreeProgressView,
  TreeView,
} from './children/actor-tree/index.js';
import { reload } from './effects.js';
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
  init: () => ({ model: { opened: null }, state: { _tag: 'Idle' } }),
  on: {
    FileOpened: ({ path }, { data }) => ({
      model: {
        opened: changesIn(data.files.value).files.some(
          (file) => file.path === path,
        )
          ? { _tag: 'Diff', path }
          : { _tag: 'Contents', path },
      },
    }),
    ReviewOpened: ({ path }) => ({
      model: { opened: { _tag: 'FolderReview', path } },
    }),
    NextAsked: (_, { model, data }) => {
      const root = treeOf(changesIn(data.files.value));
      const opened = model.opened;
      if (opened?._tag === 'FolderReview') {
        const path = nextFolderOf(root, opened.path);
        return path === null
          ? {}
          : { model: { opened: { _tag: 'FolderReview', path } } };
      }
      const path = nextFileOf(root.changed, opened?.path ?? null);
      return path === null ? {} : { model: { opened: { _tag: 'Diff', path } } };
    },
    PreviousAsked: (_, { model, data }) => {
      const root = treeOf(changesIn(data.files.value));
      const opened = model.opened;
      if (opened === null) return {};
      if (opened._tag === 'FolderReview') {
        const path = previousFolderOf(root, opened.path);
        return path === null
          ? {}
          : { model: { opened: { _tag: 'FolderReview', path } } };
      }
      const path = previousFileOf(root.changed, opened.path);
      return path === null ? {} : { model: { opened: { _tag: 'Diff', path } } };
    },
    DiffClosed: () => ({ model: { opened: null } }),
    Closed: (_, { props }) => ({
      command: Router.push(routes.Project({ id: props.project })),
    }),
  },
  states: {
    Idle: {
      on: { ReloadAsked: () => ({ state: { _tag: 'Reloading' } }) },
    },
    Reloading: {
      on: {
        Reloaded: (_, { props, model }) => ({
          state: { _tag: 'Idle' },
          command: [
            ChangedFiles.refresh({
              project: props.project,
              source: props.source,
            }),
            ...(model.opened === null
              ? []
              : [
                  model.opened._tag === 'Contents'
                    ? ContentsData.refresh({
                        project: props.project,
                        source: props.source,
                        path: model.opened.path,
                      })
                    : Patch.refresh({
                        project: props.project,
                        source: props.source,
                        path: model.opened.path,
                      }),
                ]),
          ],
        }),
        ReloadFailed: ({ message }) => ({
          state: { _tag: 'ReloadFailed', message },
        }),
      },
      workers: { reload: { run: reload } },
    },
    ReloadFailed: {
      on: { ReloadAsked: () => ({ state: { _tag: 'Reloading' } }) },
    },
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
        props.source !== null &&
        model.opened !== null &&
        model.opened._tag !== 'Contents',
      key: ({ model }) => `${model.opened?._tag}:${model.opened?.path}`,
      props: ({ props, model }) => ({
        project: props.project,
        source: props.source,
        kind: model.opened?._tag === 'FolderReview' ? 'folder' : 'file',
        path: model.opened?.path ?? '',
      }),
      emits: {
        Next: () => ({ _tag: 'NextAsked' }),
        Previous: () => ({ _tag: 'PreviousAsked' }),
        Closed: () => ({ _tag: 'DiffClosed' }),
      },
    }),
    contents: Actor.child(Contents, {
      while: ({ props, model }) =>
        props.source !== null && model.opened?._tag === 'Contents',
      key: ({ model }) => model.opened?.path ?? '',
      props: ({ props, model }) => ({
        project: props.project,
        source: props.source,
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
    opened={
      self.children.diff !== undefined ? (
        <DiffView key={self.children.diff.key} instance={self.children.diff} />
      ) : self.children.contents !== undefined ? (
        <ContentsView
          key={self.children.contents.key}
          instance={self.children.contents}
        />
      ) : null
    }
  />
));
