import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { decline, save, toVideo } from './commands.ts';
import {
  type BookmarksShape,
  canSaveOf,
  type Change,
  rowOf,
  taggingOf,
  tagsFrom,
  isLatestOf,
  startedOf,
  without,
} from './shared/index.ts';

export const init: InitOf<typeof BookmarksShape> = () => ({
  model: {
    draft: '',
    latest: [],
    unsaved: [],
    query: '',
    filter: 'all',
    tag: null,
    tagging: null,
    tagsDraft: '',
    noVideo: null,
    shared: [],
  },
});

type Data = InstanceOf<typeof BookmarksShape>;

const saving = ({ model, props }: Data, change: Change) => ({
  model: startedOf(model, props.computer.id, change),
  command: save({ computer: props.computer.id, change }),
});

const writable = (data: Data, id: string) => rowOf(data, id)?.writable === true;

const changing = (data: Data, change: Exclude<Change, { _tag: 'Save' }>) =>
  writable(data, change.id) ? saving(data, change) : {};

export const updates: UpdatesOf<typeof BookmarksShape> = {
  Drafted: ({ url }) => ({ model: { draft: url } }),
  LinkShared: ({ id, url }, { model }) =>
    model.shared.some((each) => each.id === id)
      ? {}
      : { model: { shared: [...model.shared, { id, url }] } },
  SharedPicked: ({ id }, data) => {
    const link = data.model.shared.find((each) => each.id === id);
    if (link === undefined || !data.props.computer.reachable) return {};
    const { model, command } = saving(data, {
      _tag: 'Save',
      url: link.url,
      link: id,
    });
    return {
      model: {
        ...model,
        shared: data.model.shared.filter((each) => each.id !== id),
      },
      command,
    };
  },
  SaveAsked: (_, data) => {
    if (!canSaveOf(data)) return {};
    const { model, command } = saving(data, {
      _tag: 'Save',
      url: data.model.draft.trim(),
      link: null,
    });
    return { model: { ...model, draft: '' }, command };
  },
  Searched: ({ text }) => ({ model: { query: text } }),
  Filtered: ({ filter }) => ({ model: { filter } }),
  TagPicked: ({ tag }) => ({ model: { tag } }),
  ReadSet: ({ id, read }, data) => changing(data, { _tag: 'Read', id, read }),
  Opened: ({ id }, data) =>
    rowOf(data, id)?.read === false
      ? changing(data, { _tag: 'Read', id, read: true })
      : {},
  TagsOpened: ({ id }, data) =>
    writable(data, id)
      ? {
          model: {
            tagging: id,
            tagsDraft: rowOf(data, id)?.tags.join(', ') ?? '',
          },
        }
      : {},
  TagsDrafted: ({ text }) => ({ model: { tagsDraft: text } }),
  TagsSaved: (_, data) => {
    const row = taggingOf(data);
    if (row === null || !row.writable) return { model: { tagging: null } };
    const { model, command } = saving(data, {
      _tag: 'Tag',
      id: row.id,
      tags: tagsFrom(data.model.tagsDraft),
    });
    return { model: { ...model, tagging: null }, command };
  },
  TagsClosed: () => ({ model: { tagging: null } }),
  Removed: ({ id }, data) => changing(data, { _tag: 'Remove', id }),
  SentToVideo: ({ id }, data) => {
    const row = rowOf(data, id);
    return row === null || !row.video
      ? {}
      : { model: { noVideo: null }, command: toVideo({ id, url: row.url }) };
  },
  RetryAsked: ({ change }, data) =>
    data.props.computer.reachable ? saving(data, change) : {},
  Dropped: ({ change }, { model, props }) => ({
    model: { unsaved: without(model.unsaved, props.computer.id, change) },
    ...(change._tag === 'Save' && change.link !== null
      ? { command: decline({ link: change.link }) }
      : {}),
  }),
  Failed: ({ computer, change, refused }, { model }) =>
    !isLatestOf(model, computer, change)
      ? {}
      : {
          model: {
            unsaved: [
              { computer, change, refused },
              ...without(model.unsaved, computer, change),
            ],
          },
        },
  VideoMissed: ({ id }) => ({ model: { noVideo: id } }),
};
