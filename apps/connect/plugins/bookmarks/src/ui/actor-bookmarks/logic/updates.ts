import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  remember,
  remove,
  save,
  saveShared,
  setRead,
  setTags,
  toVideo,
} from './commands.ts';
import {
  type BookmarksShape,
  canSaveOf,
  pickedOf,
  rowOf,
  taggingOf,
  tagsFrom,
} from './shared/index.ts';

export const init: InitOf<typeof BookmarksShape> = () => ({
  model: {
    draft: '',
    picked: null,
    problem: null,
    query: '',
    filter: 'all',
    tag: null,
    tagging: null,
    tagsDraft: '',
    shared: [],
  },
});

type Data = InstanceOf<typeof BookmarksShape>;

const writableRow = (data: Data, id: string) => {
  const picked = pickedOf(data);
  const row = rowOf(data, id);
  return picked === null || row === null || !row.writable
    ? null
    : { place: picked.key, row };
};

export const updates: UpdatesOf<typeof BookmarksShape> = {
  Drafted: ({ url }) => ({ model: { draft: url } }),
  Picked: ({ place }) => ({
    model: { picked: place, problem: null, tag: null, tagging: null },
    command: remember({ place }),
  }),
  Settled: ({ place }) => ({ model: { picked: place } }),
  LinkShared: ({ id, url }, { model }) =>
    model.shared.some((each) => each.id === id)
      ? {}
      : { model: { shared: [...model.shared, { id, url }] } },
  SharedSaving: ({ id }, data) => {
    const link = data.model.shared.find((each) => each.id === id);
    const target = pickedOf(data);
    return link === undefined || target === null
      ? {}
      : {
          model: {
            shared: data.model.shared.filter((each) => each.id !== id),
            problem: null,
          },
          command: saveShared({ place: target.key, url: link.url, link: id }),
        };
  },
  SaveAsked: (_, data) => {
    const target = pickedOf(data);
    return target === null || !canSaveOf(data)
      ? {}
      : {
          model: { draft: '', problem: null },
          command: save({ place: target.key, url: data.model.draft.trim() }),
        };
  },
  Searched: ({ text }) => ({ model: { query: text } }),
  Filtered: ({ filter }) => ({ model: { filter } }),
  TagPicked: ({ tag }) => ({ model: { tag } }),
  ReadSet: ({ id, read }, data) => {
    const found = writableRow(data, id);
    return found === null
      ? {}
      : {
          model: { problem: null },
          command: setRead({ place: found.place, id, read }),
        };
  },
  Opened: ({ id }, data) => {
    const found = writableRow(data, id);
    return found === null || found.row.read
      ? {}
      : { command: setRead({ place: found.place, id, read: true }) };
  },
  TagsOpened: ({ id }, data) => {
    const found = writableRow(data, id);
    return found === null
      ? {}
      : {
          model: {
            tagging: id,
            tagsDraft: found.row.tags.join(', '),
            problem: null,
          },
        };
  },
  TagsDrafted: ({ text }) => ({ model: { tagsDraft: text } }),
  TagsSaved: (_, data) => {
    const row = taggingOf(data);
    const found = row === null ? null : writableRow(data, row.id);
    return found === null
      ? { model: { tagging: null } }
      : {
          model: { tagging: null },
          command: setTags({
            place: found.place,
            id: found.row.id,
            tags: tagsFrom(data.model.tagsDraft),
          }),
        };
  },
  TagsClosed: () => ({ model: { tagging: null } }),
  Removed: ({ id }, data) => {
    const found = writableRow(data, id);
    return found === null
      ? {}
      : {
          model: { problem: null },
          command: remove({ place: found.place, id }),
        };
  },
  SentToVideo: ({ id }, data) => {
    const row = rowOf(data, id);
    return row === null || !row.video
      ? {}
      : { model: { problem: null }, command: toVideo({ url: row.url }) };
  },
  Ended: ({ failed }) =>
    failed === null ? {} : { model: { problem: failed } },
};
