import type { InstanceOf } from '@kestack/kabuki/types';
import type { Version } from '../../../../../../actions.ts';
import {
  isShort,
  keyOf,
  type Shown,
  trimmedKeyOf,
} from '../../../../logic/shared/index.ts';
import type { OpenedShape } from './shape.ts';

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

export const srcOf = (data: Data) => {
  const playing = playingOf(data);
  if (playing === null) return null;
  if (playing.copy === null) return playing.url;
  return data.model.file?.key === playing.copy ? data.model.file.src : null;
};

const stampOf = ({ edit, readyAt }: Shown) =>
  `${readyAt}:${edit?.state === 'ready' ? edit.askedAt : ''}`;

const askOf = ({ model, props }: Data, wanted: boolean) => ({
  computer: model.computer,
  id: wanted && props.item.online ? model.id : '',
  stamp: stampOf(props.item),
});

const isReadable = ({ item }: Data['props']) =>
  item.kind === 'bookmark' ? item.state === 'ready' : isShort(item);

export const summaryArgsOf = (data: Data) =>
  askOf(data, isReadable(data.props));

export const cutsArgsOf = (data: Data) => askOf(data, isShort(data.props.item));

export const transcriptArgsOf = (data: Data) => ({
  ...askOf(data, isShort(data.props.item) && data.model.tab === 'transcript'),
  version: playingOf(data)?.version ?? 'original',
});
