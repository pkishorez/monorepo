import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import {
  ChangedFiles,
  Contents as ContentsData,
  Patch,
  ReviewedFiles,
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
  activeOf,
  changesIn,
  folderReviewOf,
  keysOf,
  nextFileOf,
  nextFolderOf,
  openedTo,
  pinnedIn,
  previousFileOf,
  previousFolderOf,
  rootIn,
  viewed,
} from './shared/index.js';
import { Body } from './view/index.js';

export const Review = ReviewShape.build({
  init: () => ({ model: { opened: null }, state: { _tag: 'Idle' } }),
  on: {
    FileOpened: ({ path }, self) =>
      openedTo(
        self,
        changesIn(self.data.files.value).files.some(
          (file) => file.path === path,
        )
          ? { _tag: 'Diff', path }
          : { _tag: 'Contents', path },
      ),
    ReviewOpened: ({ path }, self) =>
      openedTo(self, folderReviewOf(self, path)),
    Viewed: ({ path }, self) => viewed(self, self.model.opened, path),
    SectionChosen: ({ path }, self) => {
      const opened = self.model.opened;
      return opened?._tag === 'FolderReview'
        ? openedTo(self, { ...opened, section: path })
        : {};
    },
    FileHovered: ({ path }, self) => {
      const at = pinnedIn(self);
      return at === null ||
        !changesIn(self.data.files.value).files.some(
          (file) => file.path === path,
        )
        ? {}
        : {
            command: Patch.prefetch({
              project: self.props.project,
              source: at,
              path,
            }),
          };
    },
    NextAsked: (_, self) => {
      const root = rootIn(self);
      const opened = self.model.opened;
      if (opened?._tag === 'FolderReview') {
        const path = nextFolderOf(root, opened.path);
        return path === null ? {} : openedTo(self, folderReviewOf(self, path));
      }
      const path = nextFileOf(root.changed, opened?.path ?? null);
      return path === null ? {} : openedTo(self, { _tag: 'Diff', path });
    },
    PreviousAsked: (_, self) => {
      const root = rootIn(self);
      const opened = self.model.opened;
      if (opened === null) return {};
      if (opened._tag === 'FolderReview') {
        const path = previousFolderOf(root, opened.path);
        return path === null ? {} : openedTo(self, folderReviewOf(self, path));
      }
      const path = previousFileOf(root.changed, opened.path);
      return path === null ? {} : openedTo(self, { _tag: 'Diff', path });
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
        Reloaded: (_, self) => {
          const { props, model } = self;
          const at = pinnedIn(self);
          return {
            state: { _tag: 'Idle' },
            command: [
              ChangedFiles.refresh({
                project: props.project,
                source: props.source,
              }),
              ...(model.opened === null || at === null
                ? []
                : [
                    model.opened._tag === 'Contents'
                      ? ContentsData.refresh({
                          project: props.project,
                          source: at,
                          path: model.opened.path,
                        })
                      : Patch.refresh({
                          project: props.project,
                          source: at,
                          path: model.opened.path,
                        }),
                  ]),
            ],
          };
        },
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
    marks: ReviewedFiles.read((self) => keysOf(self)),
  },
  children: {
    tree: Actor.child(Tree, {
      props: ({ props, model }) => ({
        project: props.project,
        source: props.source,
        opened: model.opened?.path ?? null,
        active: activeOf(model.opened),
      }),
      emits: {
        FileChosen: ({ path }) => ({ _tag: 'FileOpened', path }),
        ReviewChosen: ({ path }) => ({ _tag: 'ReviewOpened', path }),
        FileHovered: ({ path }) => ({ _tag: 'FileHovered', path }),
        Viewed: ({ path }) => ({ _tag: 'Viewed', path }),
      },
    }),
    diff: Actor.child(Diff, {
      while: (self) =>
        pinnedIn(self) !== null &&
        self.model.opened !== null &&
        self.model.opened._tag !== 'Contents',
      key: ({ model }) => `${model.opened?._tag}:${model.opened?.path}`,
      props: (self) => ({
        project: self.props.project,
        source: self.props.source,
        at: pinnedIn(self),
        kind: self.model.opened?._tag === 'FolderReview' ? 'folder' : 'file',
        path: self.model.opened?.path ?? '',
        section: activeOf(self.model.opened),
      }),
      emits: {
        SectionChosen: ({ path }) => ({ _tag: 'SectionChosen', path }),
        Viewed: ({ path }) => ({ _tag: 'Viewed', path }),
        Next: () => ({ _tag: 'NextAsked' }),
        Previous: () => ({ _tag: 'PreviousAsked' }),
        Closed: () => ({ _tag: 'DiffClosed' }),
      },
    }),
    contents: Actor.child(Contents, {
      while: (self) =>
        pinnedIn(self) !== null && self.model.opened?._tag === 'Contents',
      key: ({ model }) => model.opened?.path ?? '',
      props: (self) => ({
        project: self.props.project,
        source: pinnedIn(self),
        path: self.model.opened?.path ?? '',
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
