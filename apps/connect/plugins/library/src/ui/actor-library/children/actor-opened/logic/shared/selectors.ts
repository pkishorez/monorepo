import type { InstanceOf } from '@kestack/kabuki/types';
import type { Version } from '../../../../../../actions.ts';
import {
  isShort,
  keyOf,
  type Shown,
  trimmedKeyOf,
} from '../../../../logic/shared/index.ts';
import type { OpenedShape, Tab } from './shape.ts';

type Data = Pick<InstanceOf<typeof OpenedShape>, 'model' | 'props'>;

const copyOf = (item: Shown, version: Version) => {
  const copy = version === 'trimmed' ? item.trimmedCopy : item.copy;
  if (copy?.state !== 'kept') return null;
  return version === 'trimmed' && item.edit !== null
    ? trimmedKeyOf(item, item.edit.askedAt)
    : keyOf(item);
};

export interface Playing {
  readonly version: Version;
  readonly copy: string | null;
  readonly url: string | null;
}

export const playingOf = ({ model, props }: Data): Playing | null => {
  const { item } = props;
  if (item.kind !== 'video') return null;
  const short = isShort(item);
  const wanted = model.version ?? (short ? 'trimmed' : 'original');
  const order: ReadonlyArray<Version> =
    wanted === 'trimmed' && short
      ? ['trimmed', 'original']
      : short
        ? ['original', 'trimmed']
        : ['original'];
  for (const version of order) {
    const copy = copyOf(item, version);
    if (copy !== null && !model.broken.includes(copy))
      return { version, copy, url: null };
    const url = version === 'trimmed' ? item.trimmedUrl : item.fileUrl;
    if (item.online && url !== null) return { version, copy: null, url };
  }
  return null;
};

export const copyKeysPlaying = (data: Data): ReadonlyArray<string> => {
  const copy = playingOf(data)?.copy ?? null;
  return copy === null ? [] : [copy];
};

export const streamArgsOf = (data: Data) => {
  const playing = playingOf(data);
  return {
    computer: data.model.computer,
    url: playing?.copy === null ? playing.url : null,
  };
};

export const srcOf = (
  data: Data & Pick<InstanceOf<typeof OpenedShape>, 'data'>,
) => {
  const playing = playingOf(data);
  if (playing === null) return null;
  if (playing.copy === null) {
    const streamed = data.data.streamed.value;
    return streamed !== null && streamed.url === playing.url
      ? streamed.src
      : null;
  }
  return data.model.file?.key === playing.copy ? data.model.file.src : null;
};

export const unplayableOf = (
  data: Data & Pick<InstanceOf<typeof OpenedShape>, 'data'>,
) => {
  const playing = playingOf(data);
  const streamed = data.data.streamed.value;
  return (
    playing !== null &&
    playing.copy === null &&
    streamed !== null &&
    streamed.url === playing.url &&
    streamed.src === null
  );
};

export const tabsOf = ({ props: { item } }: Data): ReadonlyArray<Tab> =>
  item.kind === 'video'
    ? ['summary', 'transcript']
    : item.want === 'summary'
      ? ['summary']
      : ['summary', 'read'];

export const tabOf = (data: Data): Tab =>
  tabsOf(data).includes(data.model.tab) ? data.model.tab : 'summary';

export const hasNotes = ({ kind, edit }: Pick<Shown, 'kind' | 'edit'>) =>
  kind === 'bookmark' || edit !== null;

const stampOf = ({ want, state, readyAt, edit }: Shown) =>
  [want, state, readyAt, edit?.askedAt, edit?.state].join(':');

export const readArgsOf = ({ model, props: { item } }: Data) => ({
  computer: model.computer,
  id: hasNotes(item) ? model.id : '',
  online: item.online,
  copy: item.notesCopy?.state === 'kept' ? item.notesCopy.key : null,
  stamp: stampOf(item),
});
