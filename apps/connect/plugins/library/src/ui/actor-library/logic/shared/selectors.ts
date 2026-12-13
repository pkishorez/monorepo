import type { InstanceOf } from '@kestack/kabuki/types';
import type { Place } from '@kestack/connect-plugin/ui';
import { cleanLink, isVideoLink, sameLink, siteOf } from '../../../../links.ts';
import type { Kind } from '../../../../tables.ts';
import {
  type Change,
  type LibraryShape,
  type Link,
  type Show,
  type Shown,
  type Unsaved,
  UNSORTED,
  type Where,
} from './shape.ts';

type Data = InstanceOf<typeof LibraryShape>;

type Model = Data['model'];

export const keyOf = ({ computer, id }: Where) => `${computer}:${id}`;

export const whereOfKey = (key: string): Where => {
  const at = key.indexOf(':');
  return { computer: key.slice(0, at), id: key.slice(at + 1) };
};

export const ownerOf = (key: string): Where => {
  const [computer = '', id = ''] = key.split(':');
  return { computer, id };
};

const sameWhere = (one: Where, other: Where) =>
  one.computer === other.computer && one.id === other.id;

const trimmedKeysOf = (where: Where) => `${keyOf(where)}:trimmed`;

const notesKeysOf = (where: Where) => `${keyOf(where)}:notes`;

type Noted = Pick<Shown, 'kind' | 'readyAt' | 'edit'>;

const stampOf = ({ kind, readyAt, edit }: Noted) => {
  if (kind === 'bookmark') return readyAt;
  return edit?.state === 'ready' ? edit.askedAt : null;
};

export const notesKeyOf = (where: Where, item: Noted) => {
  const stamp = stampOf(item);
  return stamp === null ? null : `${notesKeysOf(where)}:${stamp}`;
};

export const trimmedKeyOf = (where: Where, askedAt: number) =>
  `${trimmedKeysOf(where)}:${askedAt}`;

export const computerKeysOf = ({ props }: Data) =>
  props.computers.map(({ id }) => id);

export const reachableOf = ({ props }: Data): ReadonlyArray<Place> =>
  props.computers.filter(({ reachable }) => reachable);

export const isReachable = (data: Data, computer: string) =>
  reachableOf(data).some(({ id }) => id === computer);

export const heardOf = ({ model, props }: Data) =>
  props.computers.every(
    ({ id, reachable }) =>
      !reachable ||
      model.seen.some(({ computer, heard }) => computer === id && heard),
  );

const idOf = (change: Change) => ('id' in change ? change.id : null);

const sameTarget = (one: Change, other: Change) => {
  if (one._tag === 'Save' || other._tag === 'Save')
    return one._tag === other._tag && 'url' in one && 'url' in other
      ? one.url === other.url
      : false;
  if (one._tag === 'Rename' || other._tag === 'Rename')
    return one._tag === other._tag;
  return idOf(one) === idOf(other);
};

export const without = <
  A extends { readonly computer: string; readonly change: Change },
>(
  all: ReadonlyArray<A>,
  computer: string,
  change: Change,
) =>
  all.filter(
    (each) => each.computer !== computer || !sameTarget(each.change, change),
  );

export const startedOf = (
  model: Pick<Model, 'latest' | 'unsaved'>,
  computer: string,
  change: Change,
) => ({
  latest: [{ computer, change }, ...without(model.latest, computer, change)],
  unsaved: without(model.unsaved, computer, change),
});

export const isLatestOf = (
  { latest }: Pick<Model, 'latest'>,
  computer: string,
  change: Change,
) =>
  latest.some(
    (each) =>
      each.computer === computer &&
      JSON.stringify(each.change) === JSON.stringify(change),
  );

export const allOf = (data: Data): ReadonlyArray<Shown> => {
  const { model, props } = data;
  return props.computers
    .flatMap((place) => {
      const seen = model.seen.find(({ computer }) => computer === place.id);
      return (seen?.items ?? []).flatMap((item): ReadonlyArray<Shown> => {
        const where = { computer: place.id, id: item.id };
        const copyAt = (key: string | null) =>
          seen?.copies.find((each) => each.key === key) ?? null;
        return [
          {
            ...item,
            computer: place.id,
            computerName: place.name,
            online: place.reachable,
            copy: copyAt(keyOf(where)),
            trimmedCopy: copyAt(
              item.edit === null
                ? null
                : trimmedKeyOf(where, item.edit.askedAt),
            ),
            notesCopy:
              copyAt(notesKeyOf(where, item)) ??
              seen?.copies.find(({ key }) =>
                key.startsWith(notesKeysOf(where)),
              ) ??
              null,
            unsaved:
              model.unsaved.find(
                ({ computer, change }) =>
                  computer === place.id && idOf(change) === item.id,
              ) ?? null,
          },
        ];
      });
    })
    .sort((a, b) => b.placedAt - a.placedAt);
};

export const itemAt = (data: Data, where: Where | null): Shown | null =>
  where === null
    ? null
    : (allOf(data).find((item) => sameWhere(item, where)) ?? null);

export const openedOf = (data: Data) => itemAt(data, data.model.opened);

export const openedKeysOf = (data: Data) =>
  openedOf(data) === null || data.model.opened === null
    ? []
    : [keyOf(data.model.opened)];

export const playingItemOf = (data: Data) => itemAt(data, data.model.playing);

export const playingKeysOf = (data: Data) =>
  playingItemOf(data) === null || data.model.playing === null
    ? []
    : [keyOf(data.model.playing)];

export const filingOf = (data: Data) => itemAt(data, data.model.filing);

export const choosingOf = (data: Data): Shown | null => {
  const { choosing } = data.model;
  return choosing === null ? null : savedAt(data, choosing);
};

export const removingOf = (data: Data) => itemAt(data, data.model.removing);

export const isWritable = (item: Shown) => item.online && !item.pending;

export const isTrimming = ({ edit }: Shown) =>
  edit?.state === 'queued' || edit?.state === 'working';

export const isShort = ({ edit }: Pick<Shown, 'edit'>) =>
  edit?.state === 'ready' && edit.file !== null;

export const isOnlyNotes = ({ kind, want }: Shown) =>
  kind === 'bookmark' || want === 'summary';

export const coversOf = ({ trimmedCopy, copy, notesCopy }: Shown) =>
  trimmedCopy ?? copy ?? notesCopy;

export const isKept = ({ trimmedCopy, copy, notesCopy }: Shown) =>
  [trimmedCopy, copy, notesCopy].some((each) => each?.state === 'kept');

export const isAway = (item: Shown) => !item.online && !isKept(item);

export const lengthOf = ({ duration, edit }: Shown) =>
  edit?.state === 'ready' && edit.length !== null ? edit.length : duration;

export const whereIs = ({ next, folder }: Shown) =>
  next ? 'Up next' : (folder ?? 'Unsorted');

export const placeName = (place: string) =>
  place === UNSORTED ? 'Unsorted' : place;

const sameName = (one: string, other: string) =>
  one.toLowerCase() === other.toLowerCase();

export const foldersOf = (data: Data): ReadonlyArray<string> => {
  const names: Array<string> = [];
  for (const { folder } of allOf(data))
    if (folder !== null && !names.some((name) => sameName(name, folder)))
      names.push(folder);
  return names.sort((a, b) => a.localeCompare(b));
};

export const spelledOf = (data: Data, folder: string | null) => {
  const name = folder?.trim() ?? '';
  return name === ''
    ? null
    : (foldersOf(data).find((known) => sameName(known, name)) ?? name);
};

const matches = (item: Shown, query: string) => {
  const text =
    `${item.title} ${item.source} ${item.folder ?? ''} ${item.about}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
};

export const computerOf = ({ model, props }: Data) =>
  props.computers.find(({ id }) => id === model.computer) ?? null;

export const hereOf = (data: Data) => {
  const chosen = computerOf(data);
  return allOf(data).filter(
    ({ computer }) => chosen === null || computer === chosen.id,
  );
};

export const isSearching = ({ model }: Data) =>
  (model.query ?? '').trim() !== '';

export const foundOf = (data: Data) =>
  hereOf(data).filter((item) => matches(item, (data.model.query ?? '').trim()));

export const nextOf = (data: Data) => hereOf(data).filter(({ next }) => next);

const isIn = (place: string) => (item: Shown) =>
  !item.next &&
  (place === UNSORTED
    ? item.folder === null
    : item.folder !== null && sameName(item.folder, place));

export const insideOf = (data: Data, place: string) =>
  hereOf(data).filter(isIn(place));

export const ofKind = (items: ReadonlyArray<Shown>, show: Show) =>
  items.filter(({ kind }) => show === 'all' || kind === show);

export interface Shelf {
  readonly place: string;
  readonly items: ReadonlyArray<Shown>;
}

export const shelvesOf = (data: Data): ReadonlyArray<Shelf> =>
  [...foldersOf(data), UNSORTED]
    .map((place) => ({ place, items: insideOf(data, place) }))
    .filter(({ items }) => items.length > 0);

export const targetOf = (data: Data): Place | null => {
  const places = reachableOf(data);
  const wanted = data.model.draft?.computer ?? data.model.computer;
  return places.find(({ id }) => id === wanted) ?? places[0] ?? null;
};

const savedAt = (data: Data, { computer, url }: Link) => {
  const key = sameLink(url);
  return (
    allOf(data).find(
      (item) => item.computer === computer && sameLink(item.url) === key,
    ) ?? null
  );
};

export const savedAlreadyOf = (data: Data, link: string) => {
  const key = sameLink(link);
  return allOf(data).find((item) => sameLink(item.url) === key) ?? null;
};

export interface Drafted {
  readonly link: string;
  readonly site: string;
  readonly guessed: Kind;
  readonly kind: Kind;
  readonly already: Shown | null;
}

export const draftedOf = (data: Data): Drafted | null => {
  const { draft } = data.model;
  const link = draft === null ? null : cleanLink(draft.url);
  if (draft === null || link === null) return null;
  const guessed = isVideoLink(link) ? 'video' : 'bookmark';
  return {
    link,
    site: siteOf(link),
    guessed,
    kind: draft.kind ?? guessed,
    already: savedAlreadyOf(data, link),
  };
};

export const canSaveOf = (data: Data) => {
  const drafted = draftedOf(data);
  return (
    drafted !== null && drafted.already === null && targetOf(data) !== null
  );
};

export const sharedReadyOf = (data: Data): ReadonlyArray<string> =>
  reachableOf(data).some(({ confirmed }) => confirmed) && heardOf(data)
    ? data.model.shared.map(({ id }) => id)
    : [];

export interface UnsavedLink {
  readonly computer: string;
  readonly change: Extract<Change, { _tag: 'Save' }>;
  readonly refused: boolean;
}

export const unsavedLinksOf = ({ model }: Data): ReadonlyArray<UnsavedLink> =>
  model.unsaved.flatMap(({ computer, change, refused }) =>
    change._tag === 'Save' ? [{ computer, change, refused }] : [],
  );

export const unsavedRenamesOf = ({
  model,
  props,
}: Data): ReadonlyArray<Unsaved & { readonly name: string }> =>
  model.unsaved
    .filter(({ change }) => change._tag === 'Rename')
    .map((each) => ({
      ...each,
      name:
        props.computers.find(({ id }) => id === each.computer)?.name ??
        'A Computer',
    }));

export const holdersOf = (data: Data, place: string) => {
  const holds = allOf(data).filter(
    ({ folder }) => folder !== null && sameName(folder, place),
  );
  return data.props.computers.filter(({ id }) =>
    holds.some(({ computer }) => computer === id),
  );
};

export const copyKeysOf = (
  { model }: Data,
  where: Where,
): ReadonlyArray<string> =>
  (model.seen.find(({ computer }) => computer === where.computer)?.copies ?? [])
    .map(({ key }) => key)
    .filter(
      (key) => key === keyOf(where) || key.startsWith(`${keyOf(where)}:`),
    );

const isRemoving = ({ model }: Data, where: Where) =>
  model.latest.some(
    ({ computer, change }) =>
      computer === where.computer &&
      change._tag === 'Remove' &&
      change.id === where.id,
  );

const orphanedOf = (data: Data): ReadonlyArray<string> =>
  data.model.seen
    .filter(({ computer, heard }) => heard && isReachable(data, computer))
    .flatMap(({ items, copies }) =>
      copies
        .map(({ key }) => key)
        .filter((key) => {
          const where = ownerOf(key);
          return (
            !items.some(({ id }) => id === where.id) && !isRemoving(data, where)
          );
        }),
    );

const isSettled = ({ edit }: Shown) => edit === null || edit.state === 'ready';

const isOldNotes = (item: Shown, key: string) => {
  const now = notesKeyOf(item, item);
  return (
    (item.kind === 'video' && item.want === 'download') ||
    (key !== now && item.notesCopy?.key === now && isKept(item))
  );
};

const replacedOf = (data: Data): ReadonlyArray<string> =>
  allOf(data).flatMap((item) => {
    const short =
      isShort(item) && item.edit !== null
        ? trimmedKeyOf(item, item.edit.askedAt)
        : null;
    return copyKeysOf(data, item).filter((key) =>
      key.startsWith(notesKeysOf(item))
        ? isOldNotes(item, key)
        : key !== keyOf(item) && key !== short && isSettled(item),
    );
  });

export const unkeptNotesOf = (data: Data): ReadonlyArray<string> =>
  allOf(data).flatMap((item) => {
    const key = notesKeyOf(item, item);
    return key !== null &&
      item.online &&
      !item.pending &&
      isKept(item) &&
      item.notesCopy?.key !== key
      ? [key]
      : [];
  });

export const outdatedOf = (data: Data): ReadonlyArray<string> => [
  ...orphanedOf(data),
  ...replacedOf(data),
];
