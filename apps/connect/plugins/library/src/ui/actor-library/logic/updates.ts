import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { cleanLink, siteOf } from '../../../links.ts';
import {
  decline,
  drop,
  forget,
  keep,
  note,
  move,
  remove,
  rename,
  retry,
  save,
  tell,
  trim,
  untrim,
  want,
} from './commands.ts';
import {
  canSaveOf,
  type Change,
  copyKeysOf,
  type Draft,
  draftedOf,
  holdersOf,
  isLatestOf,
  isReachable,
  isTrimming,
  isWritable,
  itemAt,
  keyOf,
  notesKeyOf,
  type LibraryShape,
  type Notice,
  savedAlreadyOf,
  type Shown,
  spelledOf,
  startedOf,
  targetOf,
  trimmedKeyOf,
  UNSORTED,
  type Where,
  whereIs,
  without,
} from './shared/index.ts';

type Data = InstanceOf<typeof LibraryShape>;

export const init: InitOf<typeof LibraryShape> = () => ({
  model: {
    view: 'next',
    place: null,
    show: 'all',
    computer: null,
    query: null,
    opened: null,
    noted: false,
    draft: null,
    filing: null,
    naming: false,
    choosing: null,
    renaming: null,
    seen: [],
    latest: [],
    unsaved: [],
    removing: null,
    notice: null,
    shared: [],
  },
});

const siteAt = (link: string | null, url: string) =>
  link === null ? url : siteOf(link);

const told = (
  { model }: Data,
  text: string,
  about: string,
  offers: Partial<Pick<Notice, 'undo' | 'move' | 'change'>> = {},
): Notice => ({
  at: (model.notice?.at ?? 0) + 1,
  text,
  about,
  undo: null,
  move: null,
  change: null,
  ...offers,
});

const placeOf = ({ computer, id, next, folder }: Shown): Notice['undo'] => ({
  computer,
  id,
  next,
  folder,
});

const blank = ({ model }: Data): Draft => ({
  url: '',
  kind: null,
  want: 'ready',
  next: model.place === null && model.view === 'next',
  folder: model.place === UNSORTED ? null : model.place,
  computer: null,
});

const writable = (data: Data, where: Where | null) => {
  const item = itemAt(data, where);
  return item !== null && isWritable(item) ? item : null;
};

const keeping = (item: Shown, change: Extract<Change, { _tag: 'Keep' }>) => {
  const asked = { computer: item.computer, change, title: item.title };
  if (change.version === null) {
    const key = notesKeyOf(item, item);
    return key === null || item.notesCopy !== null
      ? []
      : [keep({ ...asked, key, url: null })];
  }
  const short = change.version === 'trimmed';
  const url = short ? item.trimmedUrl : item.fileUrl;
  const copy = short ? item.trimmedCopy : item.copy;
  if (url === null || copy !== null) return [];
  const key =
    short && item.edit !== null
      ? trimmedKeyOf(item, item.edit.askedAt)
      : keyOf(item);
  return [keep({ ...asked, key, url })];
};

const NOTHING = { model: {}, command: [] };

const changing = (data: Data, computer: string, change: Change) => {
  if (!isReachable(data, computer)) return NOTHING;
  const model = startedOf(data.model, computer, change);
  if (change._tag === 'Save')
    return { model, command: [save({ computer, change })] };
  if (change._tag === 'Rename')
    return { model, command: [rename({ computer, change })] };
  const where = { computer, id: change.id };
  if (change._tag === 'Remove')
    return {
      model,
      command: [remove({ computer, change, keys: copyKeysOf(data, where) })],
    };
  const item = writable(data, where);
  if (item === null) return NOTHING;
  switch (change._tag) {
    case 'Move':
      return { model, command: [move({ computer, change })] };
    case 'Again':
      return { model, command: [retry({ computer, change })] };
    case 'Want':
      return item.want === change.want
        ? NOTHING
        : { model, command: [want({ computer, change })] };
    case 'Trim':
      return item.kind !== 'video' || isTrimming(item)
        ? NOTHING
        : { model, command: [trim({ computer, change })] };
    case 'Untrim':
      return isTrimming(item)
        ? { model, command: [untrim({ computer, change })] }
        : NOTHING;
    case 'Keep':
      return { model, command: keeping(item, change) };
  }
};

const on = (
  data: Data,
  { computer, id }: Where,
  change: (item: Shown) => Change,
) => {
  const item = writable(data, { computer, id });
  return item === null ? NOTHING : changing(data, computer, change(item));
};

const moving = (
  data: Data,
  item: Shown,
  to: { readonly next: boolean; readonly folder: string | null },
) => changing(data, item.computer, { _tag: 'Move', id: item.id, ...to });

const finished = (data: Data, where: Where) => {
  const item = writable(data, where);
  if (item === null || !item.next) return {};
  const { model, command } = moving(data, item, {
    next: false,
    folder: item.folder,
  });
  return {
    command,
    model: {
      ...model,
      opened: null,
      notice: told(
        data,
        item.folder === null
          ? 'Done, in the Vault'
          : `Done, back in ${item.folder}`,
        item.title,
        {
          undo: placeOf(item),
          move:
            item.folder === null
              ? { computer: item.computer, id: item.id }
              : null,
        },
      ),
    },
  };
};

const sharedAgain = (data: Data, item: Shown) => {
  const { model, command } =
    item.next || !isWritable(item)
      ? NOTHING
      : moving(data, item, { next: true, folder: item.folder });
  return command.length === 0
    ? {
        command,
        model: {
          ...model,
          notice: told(data, `Saved already, in ${whereIs(item)}`, item.title),
        },
      }
    : {
        command,
        model: {
          ...model,
          notice: told(data, 'Put in Up next', item.title, {
            undo: placeOf(item),
          }),
        },
      };
};

const stuck = (data: Data, where: Where) => {
  const item = itemAt(data, where);
  return item === null || isWritable(item)
    ? {}
    : {
        notice: told(
          data,
          item.online
            ? 'Not moved yet. Try again in a moment'
            : `Not moved. ${item.computerName} is away`,
          item.title,
        ),
      };
};

const placed = (
  data: Data,
  where: Where,
  to: (item: Shown) => {
    readonly next: boolean;
    readonly folder: string | null;
  },
) => {
  const item = writable(data, where);
  if (item === null) return {};
  const there = to(item);
  if (there.next === item.next && there.folder === item.folder) return {};
  const { model, command } = moving(data, item, there);
  return {
    command,
    model: {
      ...model,
      ...(there.next ? { opened: null } : {}),
      notice: told(
        data,
        there.next
          ? 'Put in Up next'
          : `Moved to ${whereIs({ ...item, ...there })}`,
        item.title,
        { undo: placeOf(item) },
      ),
    },
  };
};

export const updates: UpdatesOf<typeof LibraryShape> = {
  ViewPicked: ({ view }) => ({ model: { view, place: null } }),
  PlacePicked: ({ place }) => ({
    model: { place, view: 'vault', show: 'all' },
  }),
  ShowPicked: ({ show }) => ({ model: { show } }),
  ComputerPicked: ({ computer }) => ({ model: { computer } }),
  Searched: ({ query }) => ({ model: { query } }),
  ItemOpened: ({ computer, id }, data) =>
    itemAt(data, { computer, id }) === null
      ? {}
      : { model: { opened: { computer, id }, noted: false, draft: null } },
  NotesOpened: (_, { model }) =>
    model.opened === null ? {} : { model: { noted: true } },
  NotesClosed: () => ({ model: { noted: false } }),
  ItemClosed: () => ({ model: { opened: null } }),
  AddOpened: (_, data) => ({ model: { draft: blank(data), notice: null } }),
  LinkAsked: ({ url }, data) => ({ model: { draft: { ...blank(data), url } } }),
  Drafted: ({ _tag, ...given }, { model }) =>
    model.draft === null
      ? {}
      : { model: { draft: { ...model.draft, ...given } } },
  AddClosed: () => ({ model: { draft: null }, command: drop({}) }),
  SaveAsked: (_, data) => {
    const { draft } = data.model;
    const drafted = draftedOf(data);
    const target = targetOf(data);
    if (!canSaveOf(data) || !draft || !drafted || !target) return {};
    const folder = draft.next ? null : spelledOf(data, draft.folder);
    const { model, command } = changing(data, target.id, {
      _tag: 'Save',
      url: drafted.link,
      kind: draft.kind,
      want: draft.want,
      next: draft.next,
      folder,
      link: null,
    });
    return {
      command: [...command, drop({})],
      model: {
        ...model,
        draft: null,
        query: null,
        view: draft.next ? 'next' : 'vault',
        place: draft.next ? null : data.model.place,
        notice: told(
          data,
          draft.next
            ? 'Added to Up next'
            : `In the Vault, under ${folder ?? 'Unsorted'}`,
          drafted.site,
        ),
      },
    };
  },
  LinkShared: ({ id, url }, { model }) =>
    model.shared.some((each) => each.id === id)
      ? {}
      : { model: { shared: [...model.shared, { id, url }] } },
  SharedPicked: ({ id }, data) => {
    const shared = data.model.shared.find((each) => each.id === id);
    const target = targetOf(data);
    if (shared === undefined || target === null) return {};
    const link = cleanLink(shared.url);
    const already = link === null ? null : savedAlreadyOf(data, link);
    const left = data.model.shared.filter((each) => each.id !== id);
    if (already !== null) {
      const { model, command } = sharedAgain(data, already);
      return {
        command: [...command, decline({ link: id })],
        model: { ...model, shared: left },
      };
    }
    const { model, command } = changing(data, target.id, {
      _tag: 'Save',
      url: link ?? shared.url,
      kind: null,
      want: 'ready',
      next: true,
      folder: null,
      link: id,
    });
    return {
      command,
      model: {
        ...model,
        shared: left,
        notice: told(data, 'Added to Up next', siteAt(link, shared.url), {
          change: link === null ? null : { computer: target.id, url: link },
        }),
      },
    };
  },
  Finished: (where, data) => finished(data, where),
  Ended: (where, data) => finished(data, where),
  NextPicked: (where, data) =>
    placed(data, where, ({ folder }) => ({ next: true, folder })),
  MoveOpened: ({ computer, id }) => ({
    model: { filing: { computer, id }, naming: false, notice: null },
  }),
  NamingOpened: (_, { model }) =>
    model.filing === null ? {} : { model: { naming: true } },
  MoveClosed: () => ({ model: { filing: null } }),
  Moved: ({ folder, ...where }, data) => {
    const { command = [], model = stuck(data, where) } = placed(
      data,
      where,
      ({ next }) => ({ next, folder: spelledOf(data, folder) }),
    );
    return { command, model: { ...model, filing: null } };
  },
  ChoosingOpened: ({ computer, url }) => ({
    model: { choosing: { computer, url }, notice: null },
  }),
  ChoosingClosed: () => ({ model: { choosing: null } }),
  WantPicked: ({ want: wanted, ...where }, data) => {
    const { model, command } = on(data, where, ({ id }) => ({
      _tag: 'Want',
      id,
      want: wanted,
    }));
    return { command, model: { ...model, choosing: null } };
  },
  RenameOpened: ({ folder }) => ({
    model: { renaming: folder, notice: null },
  }),
  RenameClosed: () => ({ model: { renaming: null } }),
  FolderRenamed: ({ from, to }, data) => {
    const name = to.trim();
    if (from === UNSORTED || name === '' || name === from)
      return { model: { renaming: null } };
    const change = { _tag: 'Rename', from, to: name } as const;
    const places = holdersOf(data, from).filter(({ reachable }) => reachable);
    if (places.length === 0) return { model: { renaming: null } };
    return {
      model: {
        ...places.reduce((model, { id }) => startedOf(model, id, change), {
          latest: data.model.latest,
          unsaved: data.model.unsaved,
        }),
        renaming: null,
        place: data.model.place === from ? name : data.model.place,
      },
      command: places.map(({ id }) => rename({ computer: id, change })),
    };
  },
  RemoveAsked: (where, data) =>
    writable(data, where) === null
      ? {}
      : {
          model: {
            removing: { computer: where.computer, id: where.id },
            filing: null,
          },
        },
  RemoveClosed: () => ({ model: { removing: null } }),
  Removed: ({ computer, id }, data) => {
    const { model, command } = changing(data, computer, { _tag: 'Remove', id });
    return {
      command,
      model: {
        ...model,
        removing: null,
        ...(command.length > 0
          ? { opened: null, filing: null, notice: null }
          : {}),
      },
    };
  },
  Undone: (_, data) => {
    const undo = data.model.notice?.undo ?? null;
    if (undo === null) return {};
    const { model, command } = on(data, undo, ({ id }) => ({
      _tag: 'Move',
      id,
      next: undo.next,
      folder: undo.folder,
    }));
    return {
      command,
      model: { ...model, notice: null, filing: null },
    };
  },
  KeepAsked: ({ version, ...where }, data) =>
    on(data, where, ({ id }) => ({ _tag: 'Keep', id, version })),
  CopiesRemoved: ({ computer, id }, data) => ({
    command: forget({ computer, keys: copyKeysOf(data, { computer, id }) }),
  }),
  NotesMissed: ({ computer, id }, data) => {
    const item = itemAt(data, { computer, id });
    const key = item === null ? null : notesKeyOf(item, item);
    return item === null || key === null
      ? {}
      : { command: note({ computer, id, key, title: item.title }) };
  },
  CopyOutdated: ({ computer, key }) => ({
    command: forget({ computer, keys: [key] }),
  }),
  TrimAsked: ({ choice, ...where }, data) =>
    on(data, where, ({ id }) => ({ _tag: 'Trim', id, choice })),
  TrimCancelled: (where, data) =>
    on(data, where, ({ id }) => ({ _tag: 'Untrim', id })),
  RetryAsked: (where, data) =>
    on(data, where, ({ id }) => ({ _tag: 'Again', id })),
  Watched: ({ computer, id, watched: share }, data) =>
    writable(data, { computer, id }) === null
      ? {}
      : { command: tell({ computer, id, watched: share }) },
  Seen: ({ _tag, ...seen }, { model }) => ({
    model: {
      seen: [
        ...model.seen.filter(({ computer }) => computer !== seen.computer),
        seen,
      ],
    },
  }),
  ChangeRetried: ({ computer, change }, data) =>
    changing(data, computer, change),
  Dropped: ({ computer, change }, { model }) => ({
    model: { unsaved: without(model.unsaved, computer, change) },
    ...(change._tag === 'Save' && change.link !== null
      ? { command: decline({ link: change.link }) }
      : {}),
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
