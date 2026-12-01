import type { InstanceOf } from '@kestack/kabuki/types';
import { prefsOf, type Tab } from '../../../../../logic/shared/index.ts';
import type { VideoScreenShape } from '../index.ts';

type Data = InstanceOf<typeof VideoScreenShape>;

export type Phase =
  | 'Loading'
  | 'Working'
  | 'Stopped'
  | 'Failed'
  | 'Done'
  | 'Gone';

const rowsOf = <R>(result: {
  readonly _tag: string;
  readonly value?: ReadonlyArray<R> | null;
}) => (result._tag === 'Pending' ? [] : (result.value ?? []));

export const videoOf = ({ data }: Data) => rowsOf(data.video.value)[0] ?? null;

export const detailOf = ({ data }: Data) =>
  rowsOf(data.detail.value)[0] ?? null;

export const watchedOf = ({ data }: Data) =>
  rowsOf(data.watched.value)[0] ?? null;

export const screenPrefsOf = ({ data }: Data) => prefsOf(data.prefs.value);

export const isPending = ({ data }: Data) =>
  data.video.value._tag === 'Pending';

export const phaseOf = (data: Data): Phase => {
  const video = videoOf(data);
  if (video === null) return isPending(data) ? 'Loading' : 'Gone';
  switch (video.state) {
    case 'queued':
    case 'running':
      return 'Working';
    case 'stopped':
      return 'Stopped';
    case 'failed':
      return 'Failed';
    case 'done':
      return 'Done';
  }
};

export const isUnfinished = (data: Data) => {
  const phase = phaseOf(data);
  return phase === 'Working' || phase === 'Stopped' || phase === 'Failed';
};

export const writableOf = ({ props }: Data) => props.block === null;

export const tabOf = (data: Data): Tab =>
  data.model.tab ?? watchedOf(data)?.tab ?? 'summary';

export const titleOf = (data: Data) => videoOf(data)?.title ?? null;

export const cutIndexesOf = (data: Data) => {
  const removed = detailOf(data)?.cuts?.removed ?? [];
  const { filter } = data.model;
  return removed.flatMap((cut, n) =>
    filter === null || cut.kind === filter ? [n] : [],
  );
};

export const oneVideoOf = ({ model }: Pick<Data, 'model'>) => ({
  key: model.key,
  id: model.id,
});

export const isPlaying = ({ model }: Pick<Data, 'model'>) =>
  model.playing !== null;

export const clipKeyOf = ({ model }: Pick<Data, 'model'>) =>
  String(model.playing ?? -1);

export const clipInputOf = ({ model }: Pick<Data, 'model'>) => ({
  key: model.key,
  id: model.id,
  n: model.playing ?? 0,
});

export const clipPropsOf = (data: Data) => {
  const n = data.model.playing ?? 0;
  const shown = cutIndexesOf(data);
  const at = shown.indexOf(n);
  return {
    removal: detailOf(data)?.cuts?.removed[n] ?? null,
    previous: at > 0 ? (shown[at - 1] ?? null) : null,
    next: at >= 0 ? (shown[at + 1] ?? null) : null,
    origins: data.props.origins,
    block: data.props.block,
    computerName: data.props.computerName,
  };
};
