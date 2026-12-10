import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  remember,
  remove,
  save,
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
    saving: false,
    problem: null,
    returned: 0,
    query: '',
    filter: 'all',
    tag: null,
    tagging: null,
    tagsDraft: '',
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

const refused = (data: Data) => ({
  model: { returned: data.model.returned + 1 },
});

export const updates: UpdatesOf<typeof BookmarksShape> = {
  Drafted: ({ url }) => ({ model: { draft: url } }),
  Picked: ({ place }) => ({
    model: { picked: place, problem: null, tag: null, tagging: null },
    command: remember({ place }),
  }),
  SaveAsked: (_, data) => {
    const target = pickedOf(data);
    return target === null || !canSaveOf(data)
      ? {}
      : {
          model: { draft: '', saving: true, problem: null },
          command: save({ place: target.key, url: data.model.draft.trim() }),
        };
  },
  Saved: ({ failed }) =>
    failed === null
      ? { model: { saving: false } }
      : { model: { saving: false, problem: failed } },
  Searched: ({ text }) => ({ model: { query: text } }),
  Filtered: ({ filter }) => ({ model: { filter } }),
  TagPicked: ({ tag }) => ({ model: { tag } }),
  ReadSet: ({ id, read }, data) => {
    const found = writableRow(data, id);
    return found === null
      ? refused(data)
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
      ? refused(data)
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
  Ended: ({ failed }, { model }) =>
    failed === null
      ? {}
      : { model: { problem: failed, returned: model.returned + 1 } },
};
