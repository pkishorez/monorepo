import type { InstanceOf } from '@kestack/kabuki/types';
import type { Place } from '@kestack/connect-plugin/ui';
import type { Video } from '../../../../actions.ts';
import type { Copy } from '../../../services/offline/contract/index.ts';
import {
  type Change,
  keyOf,
  trimmedKeyOf,
  trimmedKeysOf,
  type Asked,
  type Unsaved,
  type VideoShape,
} from './shape.ts';

type Data = InstanceOf<typeof VideoShape>;

type Full = Data['model'];

export interface Shown extends Video {
  readonly key: string;
  readonly writable: boolean;
  readonly copy: Copy | null;
  readonly trimmedCopy: Copy | null;
  readonly playable: boolean;
  readonly trimmed: boolean;
  readonly trimming: boolean;
  readonly saved: number | null;
  readonly unsaved: Unsaved | null;
  readonly lost: boolean;
}

export interface Adding {
  readonly url: string;
  readonly target: Place;
  readonly targets: ReadonlyArray<Place>;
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
  data.videos.status === 'ready' ? data.videos.value : null;

export const isPending = (data: Data) => {
  const result = resultOf(data);
  return result === null || result._tag === 'Pending';
};

export const allOf = (data: Data): ReadonlyArray<Shown> => {
  const { computer } = data.props;
  const result = resultOf(data);
  if (result === null || result._tag === 'Pending') return [];
  const unsaved = unsavedHere(data);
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
        edit: row.edit ?? null,
        trimmedUrl: row.trimmedUrl ?? null,
        language: row.language ?? null,
      };
      const key = keyOf(computer.id, video.id);
      const copy = copies.find((each) => each.key === key) ?? null;
      const edit = video.edit ?? null;
      const trimmedKey =
        edit === null
          ? null
          : trimmedKeyOf(computer.id, video.id, edit.askedAt);
      const trimmedCopy =
        copies.find((each) => each.key === trimmedKey) ?? null;
      const trimmed = edit?.state === 'ready';
      return {
        ...video,
        key,
        writable: computer.reachable && _meta !== undefined,
        copy,
        trimmedCopy,
        playable:
          video.state === 'ready' &&
          (computer.reachable ||
            copy?.state === 'kept' ||
            trimmedCopy?.state === 'kept'),
        trimmed,
        trimming: edit?.state === 'queued' || edit?.state === 'working',
        saved:
          trimmed && edit.length !== null && video.duration !== null
            ? Math.max(0, video.duration - edit.length)
            : null,
        unsaved:
          unsaved.find(
            ({ change }) => change._tag !== 'Save' && change.id === video.id,
          ) ?? null,
        lost: data.model.lost === video.id,
      };
    });
};

export const rowOf = (data: Data, id: string) =>
  allOf(data).find((video) => video.id === id) ?? null;

export const canSaveOf = ({ model, props }: Data) =>
  model.draft.trim() !== '' && props.computer.reachable;

export const addingOf = ({ data, model, props }: Data): Adding | null => {
  const asked = data.asked.value;
  if (asked === null || model.addClosed) return null;
  const targets = props.computers.filter(({ reachable }) => reachable);
  const wanted = model.addTo ?? props.computer.id;
  const target = targets.find(({ id }) => id === wanted) ?? targets[0];
  return target === undefined
    ? null
    : { url: model.addDraft ?? asked, target, targets };
};

export const playingOf = (data: Data) =>
  data.model.playing === null ? null : rowOf(data, data.model.playing);

export const versionOf = (data: Data): 'original' | 'trimmed' => {
  const playing = playingOf(data);
  return data.model.version === 'trimmed' && playing?.trimmed === true
    ? 'trimmed'
    : 'original';
};

export const copyOf = (video: Shown, version: 'original' | 'trimmed') =>
  version === 'trimmed' ? video.trimmedCopy : video.copy;

export const srcOf = (data: Data): string | null => {
  const playing = playingOf(data);
  if (playing === null) return null;
  if (data.model.src !== null) return data.model.src;
  const version = versionOf(data);
  if (copyOf(playing, version)?.state === 'kept' || !playing.writable)
    return null;
  return version === 'trimmed' ? (playing.trimmedUrl ?? null) : playing.fileUrl;
};

export const watchingOf = (data: Data) =>
  data.model.watching && playingOf(data) !== null;

export const stampOf = (video: Shown | null) =>
  video === null
    ? ''
    : `${video.id}:${video.edit?.state ?? 'none'}:${video.edit?.askedAt ?? 0}`;

export const refreshingOf = (data: Data): ReadonlyArray<string> => {
  const stamp = stampOf(playingOf(data));
  return stamp === data.model.stamp ? [] : [stamp];
};

export const transcriptOf = (data: Data) => {
  const entry = data.data.transcript;
  return entry.status === 'ready' ? entry.value : null;
};

export const summaryOf = (data: Data) => {
  const entry = data.data.summary;
  return entry.status === 'ready' ? entry.value : null;
};

export const sharedReadyOf = ({ model, props }: Data): ReadonlyArray<string> =>
  props.computer.confirmed ? model.shared.map(({ id }) => id) : [];

export const trimmedCopiesOf = (
  data: Data,
  id: string,
): ReadonlyArray<string> => {
  const copies = data.data.copies;
  return copies.status !== 'ready'
    ? []
    : copies.value
        .map(({ key }) => key)
        .filter((key) =>
          key.startsWith(trimmedKeysOf(data.props.computer.id, id)),
        );
};

export const outdatedOf = (data: Data): ReadonlyArray<string> =>
  allOf(data).flatMap((video) =>
    video.trimmed &&
    video.edit &&
    !(data.model.playing === video.id && data.model.src !== null)
      ? trimmedCopiesOf(data, video.id).filter(
          (key) =>
            key !==
            trimmedKeyOf(data.props.computer.id, video.id, video.edit!.askedAt),
        )
      : [],
  );
