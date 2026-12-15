import { Schema } from 'effect';
import { Plugin, Replica } from '@kestack/connect-plugin/ui';
import {
  isVideoLink,
  type Item,
  ItemNotFound,
  moveItem,
  NotALink,
  renameFolder,
  saveItem,
  siteOf,
  titleOf,
  trimItem,
  wantItem,
  watch,
  watchedItem,
} from '../../actions.ts';
import { LibraryPlugin } from '../../plugin.ts';

export const Items = Plugin.collection('items', {
  plugin: LibraryPlugin,
  from: watch,
});

const library = Plugin.client(LibraryPlugin).on;

const on = { computer: Schema.String };

const One = Schema.Struct({ ...on, id: Schema.String });

type Draft = { -readonly [K in keyof Item]: Item[K] };

const queuedOf = (
  url: string,
  given: Pick<Item, 'kind' | 'want' | 'next' | 'folder'>,
): Item => ({
  ...given,
  id: crypto.randomUUID(),
  url,
  title: titleOf(url),
  source: siteOf(url),
  about: '',
  picture: null,
  framed: false,
  placedAt: Date.now(),
  watched: 0,
  savedAt: Date.now(),
  readyAt: null,
  state: 'queued',
  progress: 0,
  error: null,
  duration: null,
  language: null,
  file: null,
  fileUrl: null,
  size: null,
  edit: null,
  trimmedUrl: null,
});

export const SaveItem = Replica.mutation('SaveItem', {
  requires: { items: Items },
  args: Schema.Struct({ ...on, ...saveItem.input }),
  error: NotALink,
  optimistic: ({ computer, url, kind, want, next, folder }, { items }) =>
    items.at({ computer }).insert(
      queuedOf(url, {
        kind: kind ?? (isVideoLink(url) ? 'video' : 'bookmark'),
        want: want ?? 'ready',
        next: next ?? true,
        folder: folder ?? null,
      }),
    ),
  run: ({ computer, ...input }) => library(computer).save_item(input),
  commit: (item, { computer }, { items }) =>
    items.at({ computer }).insert([item]),
});

export const MoveItem = Replica.mutation('MoveItem', {
  requires: { items: Items },
  args: Schema.Struct({ ...on, ...moveItem.input }),
  error: ItemNotFound,
  optimistic: ({ computer, id, next, folder }, { items }) =>
    items.at({ computer }).update(id, (item) => {
      item.next = next ?? item.next;
      if (folder !== undefined) item.folder = folder;
      item.placedAt = Date.now();
    }),
  run: ({ computer, ...input }) => library(computer).move_item(input),
  commit: (item, { computer }, { items }) =>
    items.at({ computer }).upsert([item]),
});

export const RenameFolder = Replica.mutation('RenameFolder', {
  requires: { items: Items },
  args: Schema.Struct({
    ...on,
    ...renameFolder.input,
    ids: Schema.Array(Schema.String),
  }),
  optimistic: ({ computer, to, ids }, { items }) => {
    for (const id of ids)
      items.at({ computer }).update(id, (item) => {
        item.folder = to;
      });
  },
  run: ({ computer, from, to }) =>
    library(computer).rename_folder({ from, to }),
  commit: ({ items: moved }, { computer }, { items }) =>
    items.at({ computer }).upsert(moved),
});

export const WatchedItem = Replica.mutation('WatchedItem', {
  requires: { items: Items },
  args: Schema.Struct({ ...on, ...watchedItem.input }),
  error: ItemNotFound,
  optimistic: ({ computer, id, watched }, { items }) =>
    items.at({ computer }).update(id, (item) => {
      item.watched = watched;
    }),
  run: ({ computer, ...input }) => library(computer).watched_item(input),
  commit: (item, { computer }, { items }) =>
    items.at({ computer }).upsert([item]),
});

export const RetryItem = Replica.mutation('RetryItem', {
  requires: { items: Items },
  args: One,
  error: ItemNotFound,
  optimistic: ({ computer, id }, { items }) =>
    items.at({ computer }).update(id, (item) => {
      item.state = 'queued';
      item.progress = 0;
      item.error = null;
    }),
  run: ({ computer, id }) => library(computer).retry_item({ id }),
  commit: (item, { computer }, { items }) =>
    items.at({ computer }).upsert([item]),
});

export const RemoveItem = Replica.mutation('RemoveItem', {
  requires: { items: Items },
  args: One,
  error: ItemNotFound,
  optimistic: ({ computer, id }, { items }) =>
    items.at({ computer }).delete(id),
  run: ({ computer, id }) => library(computer).remove_item({ id }),
  commit: ({ removed }, { computer }, { items }) =>
    items.at({ computer }).remove([removed]),
});

export const WantItem = Replica.mutation('WantItem', {
  requires: { items: Items },
  args: Schema.Struct({ ...on, ...wantItem.input }),
  error: ItemNotFound,
  optimistic: ({ computer, id, want }, { items }) =>
    items.at({ computer }).update(id, (item) => {
      item.want = want;
    }),
  run: ({ computer, ...input }) => library(computer).want_item(input),
  commit: (item, { computer }, { items }) =>
    items.at({ computer }).upsert([item]),
});

const trimmed = (item: Draft, choice: typeof trimItem.input.choice.Type) => {
  item.edit = {
    choice,
    state: 'queued',
    step: item.state === 'ready' ? 'listening' : 'waiting',
    progress: 0,
    error: null,
    missing: null,
    file: null,
    size: null,
    length: null,
    cuts: null,
    askedAt: Date.now(),
  };
  item.trimmedUrl = null;
};

export const TrimItem = Replica.mutation('TrimItem', {
  requires: { items: Items },
  args: Schema.Struct({ ...on, ...trimItem.input }),
  error: ItemNotFound,
  optimistic: ({ computer, id, choice }, { items }) =>
    items.at({ computer }).update(id, (item) => trimmed(item, choice)),
  run: ({ computer, ...input }) => library(computer).trim_item(input),
  commit: (item, { computer }, { items }) =>
    items.at({ computer }).upsert([item]),
});
