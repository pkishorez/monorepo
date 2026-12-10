import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  add,
  close,
  dismiss,
  forget,
  keep,
  open,
  remember,
  remove,
  retry,
  save,
  saveShared,
  trim,
  untrim,
} from './commands.ts';
import {
  addingOf,
  canSaveOf,
  copyOf,
  pickedOf,
  playingOf,
  rowOf,
  trimmedCopiesOf,
  trimmedKeyOf,
  type VideoShape,
} from './shared/index.ts';

export const init: InitOf<typeof VideoShape> = () => ({
  model: {
    draft: '',
    picked: null,
    problem: null,
    addDraft: null,
    addClosed: false,
    playing: null,
    src: null,
    version: 'trimmed',
    choice: 'normal',
    watching: false,
    pane: 'transcript',
    stamp: '',
    shared: [],
  },
});

type Data = InstanceOf<typeof VideoShape>;

const writableRow = (data: Data, id: string) => {
  const picked = pickedOf(data);
  const row = rowOf(data, id);
  return picked === null || row === null || !row.writable
    ? null
    : { place: picked.key, row };
};

const closing = (data: Data) =>
  data.model.src === null ? {} : { command: close({ src: data.model.src }) };

export const updates: UpdatesOf<typeof VideoShape> = {
  Drafted: ({ url }) => ({ model: { draft: url } }),
  SaveAsked: (_, data) => {
    const target = pickedOf(data);
    return target === null || !canSaveOf(data)
      ? {}
      : {
          model: { draft: '', problem: null },
          command: save({ place: target.key, url: data.model.draft.trim() }),
        };
  },
  Settled: ({ place }) => ({ model: { picked: place } }),
  LinkShared: ({ id, url }, { model }) =>
    model.shared.some((each) => each.id === id)
      ? {}
      : { model: { shared: [...model.shared, { id, url }] } },
  SharedPicked: ({ id }, data) => {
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
  CopyOutdated: ({ key }, data) => {
    const picked = pickedOf(data);
    return picked === null
      ? {}
      : { command: forget({ computer: picked.key, key, src: null }) };
  },
  Picked: ({ place }) => ({
    model: { picked: place, problem: null },
    command: remember({ place }),
  }),
  AddDrafted: ({ url }) => ({ model: { addDraft: url } }),
  AddConfirmed: (_, data) => {
    const adding = addingOf(data);
    if (adding === null || adding.target === null || adding.url.trim() === '')
      return {};
    return {
      model: {
        addClosed: true,
        problem: null,
        picked: adding.target.key,
      },
      command: add({ place: adding.target.key, url: adding.url.trim() }),
    };
  },
  AddDismissed: () => ({ model: { addClosed: true }, command: dismiss({}) }),
  Played: ({ id }, data) => {
    const picked = pickedOf(data);
    const row = rowOf(data, id);
    if (picked === null || row === null || !row.playable) return {};
    const version =
      row.trimmed && (picked.reachable || row.trimmedCopy?.state === 'kept')
        ? 'trimmed'
        : 'original';
    const copy = copyOf(row, version);
    const opened = {
      model: { playing: id, src: null, problem: null, version },
    };
    return copy?.state === 'kept'
      ? { ...opened, command: open({ computer: picked.key, key: copy.key }) }
      : opened;
  },
  VersionPicked: ({ version }, data) => {
    const picked = pickedOf(data);
    const row = playingOf(data);
    if (picked === null || row === null || data.model.version === version)
      return {};
    if (version === 'trimmed' && !row.trimmed) return {};
    const copy = copyOf(row, version);
    const closed =
      data.model.src === null ? [] : [close({ src: data.model.src })];
    return {
      model: { version, src: null },
      command:
        copy?.state === 'kept'
          ? [...closed, open({ computer: picked.key, key: copy.key })]
          : closed,
    };
  },
  WatchOpened: (_, data) =>
    playingOf(data) === null ? {} : { model: { watching: true } },
  WatchClosed: () => ({ model: { watching: false } }),
  PanePicked: ({ pane }) => ({ model: { pane } }),
  ChoicePicked: ({ choice }) => ({ model: { choice } }),
  Refreshed: ({ stamp }) => ({ model: { stamp } }),
  TrimAsked: ({ id, choice }, data) => {
    const found = writableRow(data, id);
    if (found === null || found.row.trimming) return {};
    return {
      model: { problem: null, choice },
      command: trim({ place: found.place, id, choice }),
    };
  },
  TrimCancelled: ({ id }, data) => {
    const found = writableRow(data, id);
    return found === null || !found.row.trimming
      ? {}
      : {
          model: { problem: null },
          command: untrim({ place: found.place, id }),
        };
  },
  KeepTrimmedAsked: ({ id }, data) => {
    const found = writableRow(data, id);
    if (
      found === null ||
      !found.row.trimmed ||
      found.row.trimmedUrl === null ||
      found.row.trimmedUrl === undefined ||
      !found.row.edit ||
      found.row.trimmedCopy !== null
    )
      return {};
    return {
      model: { problem: null },
      command: keep({
        computer: found.place,
        key: trimmedKeyOf(found.place, id, found.row.edit.askedAt),
        title: `${found.row.title ?? found.row.url} (trimmed)`,
        url: found.row.trimmedUrl,
      }),
    };
  },
  TrimmedCopyRemoved: ({ id }, data) => {
    const picked = pickedOf(data);
    const row = rowOf(data, id);
    if (picked === null || row === null || row.trimmedCopy === null) return {};
    const playingHere =
      data.model.playing === id &&
      data.model.version === 'trimmed' &&
      data.model.src !== null;
    return {
      model: playingHere ? { playing: null, src: null } : {},
      command: forget({
        computer: picked.key,
        key: row.trimmedCopy.key,
        src: playingHere ? data.model.src : null,
      }),
    };
  },
  Opened: ({ src, failed }, data) => {
    if (data.model.playing === null)
      return src === null ? {} : { command: close({ src }) };
    if (src !== null) return { model: { src } };
    const row = rowOf(data, data.model.playing);
    return row !== null && row.writable
      ? {}
      : {
          model: {
            playing: null,
            problem:
              failed === null
                ? null
                : 'This video isn’t kept on this device any more.',
          },
        };
  },
  PlayerClosed: (_, data) => ({
    model: { playing: null, src: null, watching: false },
    ...closing(data),
  }),
  KeepAsked: ({ id }, data) => {
    const found = writableRow(data, id);
    if (
      found === null ||
      found.row.state !== 'ready' ||
      found.row.fileUrl === null ||
      found.row.copy !== null
    )
      return {};
    return {
      model: { problem: null },
      command: keep({
        computer: found.place,
        key: found.row.key,
        title: found.row.title ?? found.row.url,
        url: found.row.fileUrl,
      }),
    };
  },
  CopyRemoved: ({ id }, data) => {
    const picked = pickedOf(data);
    const row = rowOf(data, id);
    if (picked === null || row === null || row.copy === null) return {};
    const playingHere =
      data.model.playing === id &&
      data.model.version === 'original' &&
      data.model.src !== null;
    return {
      model: playingHere ? { playing: null, src: null } : {},
      command: forget({
        computer: picked.key,
        key: row.key,
        src: playingHere ? data.model.src : null,
      }),
    };
  },
  RetryAsked: ({ id }, data) => {
    const found = writableRow(data, id);
    return found === null || found.row.state !== 'failed'
      ? {}
      : {
          model: { problem: null },
          command: retry({ place: found.place, id }),
        };
  },
  Removed: ({ id }, data) => {
    const found = writableRow(data, id);
    return found === null
      ? {}
      : {
          model: {
            problem: null,
            ...(data.model.playing === id
              ? { playing: null, src: null, watching: false }
              : {}),
          },
          command: remove({
            place: found.place,
            id,
            keys: [found.row.key, ...trimmedCopiesOf(data, id)],
          }),
        };
  },
  Ended: ({ failed }) =>
    failed === null ? {} : { model: { problem: failed } },
};
