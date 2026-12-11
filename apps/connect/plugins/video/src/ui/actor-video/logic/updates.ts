import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  close,
  decline,
  dismiss,
  forget,
  keep,
  open,
  remove,
  retry,
  save,
  trim,
  untrim,
} from './commands.ts';
import {
  addingOf,
  canSaveOf,
  type Change,
  copyOf,
  playingOf,
  rowOf,
  trimmedCopiesOf,
  trimmedKeyOf,
  type VideoShape,
  isLatestOf,
  startedOf,
  without,
} from './shared/index.ts';

export const init: InitOf<typeof VideoShape> = () => ({
  model: {
    draft: '',
    latest: [],
    unsaved: [],
    lost: null,
    addDraft: null,
    addClosed: false,
    addTo: null,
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
  const row = rowOf(data, id);
  return row?.writable === true ? row : null;
};

const started = ({ model, props }: Data, change: Change) => ({
  lost: null,
  ...startedOf(model, props.computer.id, change),
});

const saving = (data: Data, change: Extract<Change, { _tag: 'Save' }>) => ({
  model: started(data, change),
  command: save({ computer: data.props.computer.id, change }),
});

const keeping = (data: Data, change: Extract<Change, { _tag: 'Keep' }>) => {
  const row = writableRow(data, change.id);
  if (row === null) return {};
  const model = started(data, change);
  if (row.state !== 'ready') return { model };
  const computer = data.props.computer.id;
  const title = row.title ?? row.url;
  const trimmed = change.version === 'trimmed';
  const url = trimmed ? row.trimmedUrl : row.fileUrl;
  const copy = copyOf(row, change.version);
  if (url === null || url === undefined || copy !== null) return { model };
  if (trimmed && (!row.trimmed || !row.edit)) return { model };
  return {
    model,
    command: keep({
      computer,
      change,
      key:
        trimmed && row.edit
          ? trimmedKeyOf(computer, row.id, row.edit.askedAt)
          : row.key,
      title: trimmed ? `${title} (trimmed)` : title,
      url,
    }),
  };
};

const changing = (data: Data, change: Change) => {
  const computer = data.props.computer.id;
  if (!data.props.computer.reachable) return {};
  if (change._tag === 'Save') return saving(data, change);
  const row = writableRow(data, change.id);
  if (row === null) return {};
  const model = started(data, change);
  switch (change._tag) {
    case 'Again':
      return row.state === 'failed'
        ? { model, command: retry({ computer, change }) }
        : { model };
    case 'Trim':
      return row.trimming
        ? { model }
        : {
            model: { ...model, choice: change.choice },
            command: trim({ computer, change }),
          };
    case 'Untrim':
      return row.trimming
        ? { model, command: untrim({ computer, change }) }
        : { model };
    case 'Keep':
      return keeping(data, change);
    case 'Remove':
      return {
        model:
          data.model.playing === row.id
            ? { ...model, playing: null, src: null, watching: false }
            : model,
        command: remove({
          computer,
          change,
          keys: [row.key, ...trimmedCopiesOf(data, row.id)],
        }),
      };
  }
};

const closing = (data: Data) =>
  data.model.src === null ? {} : { command: close({ src: data.model.src }) };

export const updates: UpdatesOf<typeof VideoShape> = {
  Drafted: ({ url }) => ({ model: { draft: url } }),
  SaveAsked: (_, data) => {
    if (!canSaveOf(data)) return {};
    const { model, command } = saving(data, {
      _tag: 'Save',
      url: data.model.draft.trim(),
      link: null,
      asked: false,
    });
    return { model: { ...model, draft: '' }, command };
  },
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
      asked: false,
    });
    return {
      model: {
        ...model,
        shared: data.model.shared.filter((each) => each.id !== id),
      },
      command,
    };
  },
  CopyOutdated: ({ key }, { props }) => ({
    command: forget({ computer: props.computer.id, key, src: null }),
  }),
  AddDrafted: ({ url }) => ({ model: { addDraft: url } }),
  AddPicked: ({ computer }) => ({ model: { addTo: computer } }),
  AddConfirmed: (_, data) => {
    const adding = addingOf(data);
    if (adding === null || adding.url.trim() === '') return {};
    const computer = adding.target.id;
    const change = {
      _tag: 'Save',
      url: adding.url.trim(),
      link: null,
      asked: true,
    } as const;
    return {
      model: {
        addClosed: true,
        ...startedOf(data.model, computer, change),
      },
      command: save({ computer, change }),
      ...(computer === data.props.computer.id
        ? {}
        : { emit: { _tag: 'ComputerPicked', computer } }),
    };
  },
  AddDismissed: () => ({ model: { addClosed: true }, command: dismiss({}) }),
  Played: ({ id }, data) => {
    const { computer } = data.props;
    const row = rowOf(data, id);
    if (row === null || !row.playable) return {};
    const version =
      row.trimmed && (computer.reachable || row.trimmedCopy?.state === 'kept')
        ? 'trimmed'
        : 'original';
    const copy = copyOf(row, version);
    const opened = {
      model: { playing: id, src: null, lost: null, version },
    };
    return copy?.state === 'kept'
      ? { ...opened, command: open({ computer: computer.id, key: copy.key }) }
      : opened;
  },
  VersionPicked: ({ version }, data) => {
    const row = playingOf(data);
    if (row === null || data.model.version === version) return {};
    if (version === 'trimmed' && !row.trimmed) return {};
    const copy = copyOf(row, version);
    const closed =
      data.model.src === null ? [] : [close({ src: data.model.src })];
    return {
      model: { version, src: null },
      command:
        copy?.state === 'kept'
          ? [
              ...closed,
              open({ computer: data.props.computer.id, key: copy.key }),
            ]
          : closed,
    };
  },
  WatchOpened: (_, data) =>
    playingOf(data) === null ? {} : { model: { watching: true } },
  WatchClosed: () => ({ model: { watching: false } }),
  PanePicked: ({ pane }) => ({ model: { pane } }),
  ChoicePicked: ({ choice }) => ({ model: { choice } }),
  Refreshed: ({ stamp }) => ({ model: { stamp } }),
  TrimAsked: ({ id, choice }, data) =>
    changing(data, { _tag: 'Trim', id, choice }),
  TrimCancelled: ({ id }, data) => changing(data, { _tag: 'Untrim', id }),
  KeepTrimmedAsked: ({ id }, data) =>
    changing(data, { _tag: 'Keep', id, version: 'trimmed' }),
  TrimmedCopyRemoved: ({ id }, data) => {
    const row = rowOf(data, id);
    if (row === null || row.trimmedCopy === null) return {};
    const playingHere =
      data.model.playing === id &&
      data.model.version === 'trimmed' &&
      data.model.src !== null;
    return {
      model: playingHere ? { playing: null, src: null } : {},
      command: forget({
        computer: data.props.computer.id,
        key: row.trimmedCopy.key,
        src: playingHere ? data.model.src : null,
      }),
    };
  },
  Opened: ({ src }, data) => {
    const { playing } = data.model;
    if (playing === null)
      return src === null ? {} : { command: close({ src }) };
    if (src !== null) return { model: { src } };
    return writableRow(data, playing) === null
      ? { model: { playing: null, lost: playing } }
      : {};
  },
  PlayerClosed: (_, data) => ({
    model: { playing: null, src: null, watching: false },
    ...closing(data),
  }),
  KeepAsked: ({ id }, data) =>
    changing(data, { _tag: 'Keep', id, version: 'original' }),
  CopyRemoved: ({ id }, data) => {
    const row = rowOf(data, id);
    if (row === null || row.copy === null) return {};
    const playingHere =
      data.model.playing === id &&
      data.model.version === 'original' &&
      data.model.src !== null;
    return {
      model: playingHere ? { playing: null, src: null } : {},
      command: forget({
        computer: data.props.computer.id,
        key: row.key,
        src: playingHere ? data.model.src : null,
      }),
    };
  },
  RetryAsked: ({ id }, data) => changing(data, { _tag: 'Again', id }),
  Removed: ({ id }, data) => changing(data, { _tag: 'Remove', id }),
  ChangeRetried: ({ change }, data) => changing(data, change),
  Dropped: ({ change }, { model, props }) => ({
    model: { unsaved: without(model.unsaved, props.computer.id, change) },
    ...(change._tag === 'Save' ? { command: decline(change) } : {}),
  }),
  Failed: ({ _tag, ...failed }, { model }) =>
    !isLatestOf(model, failed.computer, failed.change)
      ? {}
      : {
          model: {
            unsaved: [
              failed,
              ...without(model.unsaved, failed.computer, failed.change),
            ],
          },
        },
};
