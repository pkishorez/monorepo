import type { InstanceOf } from '@kestack/kabuki/types';
import type { Bookmark } from '../../../../actions.ts';
import type { BookmarksShape } from './shape.ts';

type Data = InstanceOf<typeof BookmarksShape>;

export interface Place {
  readonly key: string;
  readonly computer: string;
  readonly reachable: boolean;
}

export interface Listed extends Place {
  readonly unread: number;
}

export interface Shown extends Bookmark {
  readonly writable: boolean;
}

export const placesOf = (data: Data): ReadonlyArray<Place> =>
  (data.data.computers.value ?? []).map((computer) => ({
    key: computer.id,
    computer: computer.name,
    reachable: computer.online,
  }));

export const pickOf = (
  places: ReadonlyArray<Place>,
  wanted: ReadonlyArray<string | null>,
): Place | null => {
  for (const key of wanted) {
    const found = places.find((place) => place.key === key);
    if (found !== undefined) return found;
  }
  return places.find((place) => place.reachable) ?? places[0] ?? null;
};

export const heardOf = (data: Data) => data.data.computers.value !== null;

export const pickedOf = (data: Data) =>
  pickOf(placesOf(data), [data.model.picked, data.data.remembered.value]);

export const switchesOf = (data: Data) => placesOf(data).length > 1;

const bookmarksAt = (data: Data, key: string) =>
  data.data.everywhere.value[key] ?? null;

export const isPending = (data: Data) => {
  const picked = pickedOf(data);
  return (
    picked !== null &&
    picked.reachable &&
    bookmarksAt(data, picked.key) === null
  );
};

export const allOf = (data: Data): ReadonlyArray<Shown> => {
  const picked = pickedOf(data);
  if (picked === null) return [];
  return [...(bookmarksAt(data, picked.key) ?? [])]
    .sort((a, b) => b.savedAt - a.savedAt)
    .map((bookmark) => ({ ...bookmark, writable: picked.reachable }));
};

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
  const { filter, tag, query } = data.model;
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
  data.model.tag !== null ||
  wordsOf(data.model.query).length > 0;

export const unreadOf = (data: Data) =>
  allOf(data).filter((bookmark) => !bookmark.read).length;

export const listedOf = (data: Data): ReadonlyArray<Listed> =>
  placesOf(data).map((place) => ({
    ...place,
    unread: (bookmarksAt(data, place.key) ?? []).filter(
      (bookmark) => !bookmark.read,
    ).length,
  }));

export const whyNotSaveOf = (data: Data): string | null => {
  if (!heardOf(data)) return null;
  const picked = pickedOf(data);
  if (picked === null) return 'No Computer runs Bookmarks yet.';
  if (!picked.reachable)
    return `Can’t reach ${picked.computer}, so nothing can be saved here for now.`;
  return null;
};

export const canSaveOf = (data: Data) =>
  !data.model.saving &&
  data.model.draft.trim() !== '' &&
  whyNotSaveOf(data) === null;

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

export const knownTagsOf = (data: Data): ReadonlyArray<string> => {
  const counts = new Map<string, number>();
  for (const bookmark of allOf(data))
    for (const tag of bookmark.tags)
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([tag]) => tag);
};
