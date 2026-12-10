import type { InstanceOf } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/ui';
import type { Video } from '../../../../actions.ts';
import type { Copy } from '../../../services/offline/contract/index.ts';
import { keyOf, type VideoShape } from './shape.ts';

type Data = InstanceOf<typeof VideoShape>;

export interface Place {
  readonly key: string;
  readonly computer: string;
  readonly reachable: boolean;
}

export interface Listed extends Place {
  readonly count: number;
}

export interface Shown extends Video {
  readonly key: string;
  readonly writable: boolean;
  readonly copy: Copy | null;
  readonly playable: boolean;
}

export interface Adding {
  readonly url: string;
  readonly target: Place | null;
  readonly targets: ReadonlyArray<Place>;
}

export const placesOf = (data: Data): ReadonlyArray<Place> =>
  Plugin.computersOf(data.data.computers.value).map((computer) => ({
    key: computer.id,
    computer: computer.name,
    reachable: computer.online,
  }));

const pickOf = (
  places: ReadonlyArray<Place>,
  wanted: ReadonlyArray<string | null>,
): Place | null => {
  for (const key of wanted) {
    const found = places.find((place) => place.key === key);
    if (found !== undefined) return found;
  }
  return places.find((place) => place.reachable) ?? places[0] ?? null;
};

export const heardOf = (data: Data) =>
  data.data.computers.value._tag !== 'Pending';

export const pickedOf = (data: Data) =>
  pickOf(placesOf(data), [
    data.model.picked,
    Plugin.pickedOf(data.data.picked.value),
  ]);

export const settlingOf = (data: Data): ReadonlyArray<string> => {
  const picked = pickedOf(data);
  return picked === null || picked.key === data.model.picked
    ? []
    : [picked.key];
};

export const switchesOf = (data: Data) => placesOf(data).length > 1;

const resultOf = (data: Data) => {
  const picked = pickedOf(data);
  const entry = data.data.videos;
  return picked === null ||
    picked.key !== data.model.picked ||
    entry.status !== 'ready'
    ? null
    : entry.value;
};

export const isPending = (data: Data) => {
  const picked = pickedOf(data);
  if (picked === null || !picked.reachable) return false;
  const result = resultOf(data);
  return result === null || result._tag === 'Pending';
};

const busy = (video: Video) =>
  video.state === 'queued' || video.state === 'downloading';

export const allOf = (data: Data): ReadonlyArray<Shown> => {
  const picked = pickedOf(data);
  const result = resultOf(data);
  if (picked === null || result === null || result._tag === 'Pending')
    return [];
  const copies =
    data.data.copies.status === 'ready' ? data.data.copies.value : [];
  return [...(result.value ?? [])]
    .sort((a, b) => b.savedAt - a.savedAt)
    .map(({ _meta, ...row }) => {
      const video: Video = {
        id: row.id,
        url: row.url,
        title: row.title,
        channel: row.channel,
        duration: row.duration,
        thumbnail: row.thumbnail,
        state: row.state,
        progress: row.progress,
        error: row.error,
        file: row.file,
        fileUrl: row.fileUrl,
        size: row.size,
        savedAt: row.savedAt,
        readyAt: row.readyAt,
      };
      const key = keyOf(picked.key, video.id);
      const copy = copies.find((each) => each.key === key) ?? null;
      return {
        ...video,
        key,
        writable: picked.reachable && _meta !== undefined,
        copy,
        playable:
          video.state === 'ready' &&
          (picked.reachable || copy?.state === 'kept'),
      };
    });
};

export const rowOf = (data: Data, id: string) =>
  allOf(data).find((video) => video.id === id) ?? null;

export const countOf = (data: Data): string | null => {
  const all = allOf(data);
  if (all.length === 0) return null;
  const waiting = all.filter(busy).length;
  if (waiting > 0) return `${waiting} downloading`;
  return all.length === 1 ? '1 video' : `${all.length} videos`;
};

export const listedOf = (data: Data): ReadonlyArray<Listed> => {
  const picked = pickedOf(data);
  const busyHere = allOf(data).filter(busy).length;
  return placesOf(data).map((place) => ({
    ...place,
    count: place.key === picked?.key ? busyHere : 0,
  }));
};

export const whyNotSaveOf = (data: Data): string | null => {
  if (!heardOf(data)) return null;
  const picked = pickedOf(data);
  if (picked === null) return 'No Computer runs Video yet.';
  if (!picked.reachable)
    return `Can’t reach ${picked.computer}, so nothing can be saved here for now.`;
  return null;
};

export const canSaveOf = (data: Data) =>
  data.model.draft.trim() !== '' && whyNotSaveOf(data) === null;

export const addingOf = (data: Data): Adding | null => {
  const asked = data.data.asked.value;
  if (asked === null || data.model.addClosed || !heardOf(data)) return null;
  const targets = placesOf(data).filter((place) => place.reachable);
  const picked = pickedOf(data);
  return {
    url: data.model.addDraft ?? asked,
    target: picked !== null && picked.reachable ? picked : (targets[0] ?? null),
    targets,
  };
};

export const playingOf = (data: Data) =>
  data.model.playing === null ? null : rowOf(data, data.model.playing);

export const srcOf = (data: Data): string | null => {
  const playing = playingOf(data);
  if (playing === null) return null;
  if (data.model.src !== null) return data.model.src;
  return playing.copy?.state === 'kept' || !playing.writable
    ? null
    : playing.fileUrl;
};
