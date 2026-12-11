import type { InstanceOf } from '@kestack/kabuki/types';
import type { Bookmark } from '../../../../actions.ts';
import type { Asked, BookmarksShape, Change } from './shape.ts';

type Data = InstanceOf<typeof BookmarksShape>;

type Full = Data['model'];

export interface Shown extends Bookmark {
  readonly writable: boolean;
  readonly unsaved: Change | null;
}

export interface UnsavedLink {
  readonly change: Extract<Change, { _tag: 'Save' }>;
  readonly refused: boolean;
}

const sameTarget = (one: Change, other: Change) =>
  one._tag === 'Save' || other._tag === 'Save'
    ? one._tag === 'Save' && other._tag === 'Save' && one.url === other.url
    : one.id === other.id;

export const without = <A extends Asked>(
  unsaved: ReadonlyArray<A>,
  computer: string,
  change: Change,
) =>
  unsaved.filter(
    (each) => each.computer !== computer || !sameTarget(each.change, change),
  );

export const startedOf = (
  model: Pick<Full, 'latest' | 'unsaved'>,
  computer: string,
  change: Change,
) => ({
  latest: [{ computer, change }, ...without(model.latest, computer, change)],
  unsaved: without(model.unsaved, computer, change),
});

export const isLatestOf = (
  { latest }: Pick<Full, 'latest'>,
  computer: string,
  change: Change,
) =>
  latest.some(
    (each) =>
      each.computer === computer &&
      JSON.stringify(each.change) === JSON.stringify(change),
  );

const unsavedHere = ({ model, props }: Data) =>
  model.unsaved.filter(({ computer }) => computer === props.computer.id);

export const unsavedLinksOf = (data: Data): ReadonlyArray<UnsavedLink> =>
  unsavedHere(data).flatMap(({ change, refused }) =>
    change._tag === 'Save' ? [{ change, refused }] : [],
  );

const resultOf = ({ data }: Data) =>
  data.bookmarks.status === 'ready' ? data.bookmarks.value : null;

export const isPending = (data: Data) => {
  const result = resultOf(data);
  return result === null || result._tag === 'Pending';
};

export const allOf = (data: Data): ReadonlyArray<Shown> => {
  const result = resultOf(data);
  if (result === null || result._tag === 'Pending') return [];
  const { reachable } = data.props.computer;
  const unsaved = unsavedHere(data).map(({ change }) => change);
  return [...(result.value ?? [])]
    .sort((a, b) => b.savedAt - a.savedAt)
    .map((bookmark) => ({
      id: bookmark.id,
      url: bookmark.url,
      title: bookmark.title,
      description: bookmark.description,
      icon: bookmark.icon,
      image: bookmark.image,
      site: bookmark.site,
      tags: bookmark.tags,
      read: bookmark.read,
      video: bookmark.video,
      savedAt: bookmark.savedAt,
      metaFetchedAt: bookmark.metaFetchedAt,
      writable: reachable && bookmark._meta !== undefined,
      unsaved:
        unsaved.find(
          (change) => change._tag !== 'Save' && change.id === bookmark.id,
        ) ?? null,
    }));
};

export const knownTagsOf = (data: Data): ReadonlyArray<string> => {
  const counts = new Map<string, number>();
  for (const bookmark of allOf(data))
    for (const tag of bookmark.tags)
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([tag]) => tag);
};

export const tagOf = (data: Data) =>
  data.model.tag !== null && knownTagsOf(data).includes(data.model.tag)
    ? data.model.tag
    : null;

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '');

const holds = (bookmark: Bookmark, words: ReadonlyArray<string>) => {
  const text = [
    bookmark.title,
    bookmark.description,
    bookmark.url,
    ...bookmark.tags,
  ]
    .join(' ')
    .toLowerCase();
  return words.every((word) => text.includes(word));
};

export const shownOf = (data: Data): ReadonlyArray<Shown> => {
  const { filter, query } = data.model;
  const tag = tagOf(data);
  const words = wordsOf(query);
  return allOf(data).filter(
    (bookmark) =>
      (filter !== 'unread' || !bookmark.read) &&
      (filter !== 'videos' || bookmark.video) &&
      (tag === null || bookmark.tags.includes(tag)) &&
      holds(bookmark, words),
  );
};

export const isNarrowedOf = (data: Data) =>
  data.model.filter !== 'all' ||
  tagOf(data) !== null ||
  wordsOf(data.model.query).length > 0;

export const unreadOf = (data: Data) =>
  allOf(data).filter((bookmark) => !bookmark.read).length;

export const canSaveOf = ({ model, props }: Data) =>
  model.draft.trim() !== '' && props.computer.reachable;

export const rowOf = (data: Data, id: string) =>
  allOf(data).find((bookmark) => bookmark.id === id) ?? null;

export const taggingOf = (data: Data) =>
  data.model.tagging === null ? null : rowOf(data, data.model.tagging);

const TAG_MAX = 40;

const TAGS_MAX = 20;

export const tagsFrom = (text: string): ReadonlyArray<string> =>
  [
    ...new Set(
      text
        .split(',')
        .map((tag) => tag.trim().toLowerCase().slice(0, TAG_MAX).trim())
        .filter((tag) => tag !== ''),
    ),
  ].slice(0, TAGS_MAX);

export const sharedReadyOf = ({ model, props }: Data): ReadonlyArray<string> =>
  props.computer.confirmed ? model.shared.map(({ id }) => id) : [];
