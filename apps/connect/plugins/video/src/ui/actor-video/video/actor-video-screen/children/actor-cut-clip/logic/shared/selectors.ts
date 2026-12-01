import type { InstanceOf } from '@kestack/kabuki/types';
import { assetOf, span } from '../../../../../../logic/shared/index.ts';
import {
  CUT_LABEL,
  cutSpanOf,
} from '../../../../logic/shared/selectors/index.ts';
import type { CutClipShape } from './shape.ts';

type Data = InstanceOf<typeof CutClipShape>;

export const clipTitleOf = ({ model, props }: Pick<Data, 'model' | 'props'>) =>
  props.removal === null
    ? `Cut ${model.n + 1}`
    : `Cut ${model.n + 1} · ${CUT_LABEL[props.removal.kind]}`;

export const clipAboutOf = ({ props }: Pick<Data, 'props'>) => {
  const { removal } = props;
  if (removal === null) return null;
  return {
    reason: removal.reason ?? null,
    span: `${cutSpanOf(removal)} · ${span(removal.end - removal.start)}`,
  };
};

export const clipUrlOf = ({ model, props }: Pick<Data, 'model' | 'props'>) =>
  model.clip === null ? null : assetOf(props.origins, model.clip.ref);

export const clipNoteOf = ({ model, props }: Pick<Data, 'model' | 'props'>) => {
  const { removal } = props;
  if (removal === null || model.clip === null) return null;
  const length = span(removal.end - removal.start);
  return model.clip.removed.length > 1
    ? `Removed: this ${length} cut, shown by its first 20 s and last 5 s.`
    : `Removed: ${length}. The clip starts 2 s before it.`;
};

export const clipBlockOf = ({ props }: Pick<Data, 'props'>) => {
  switch (props.block) {
    case null:
      return null;
    case 'Offline':
      return 'You’re offline, so this clip can’t be made.';
    case 'Away':
      return `${props.computerName} is offline, so this clip can’t be made.`;
    case 'NotRunning':
      return `Video isn’t running on ${props.computerName}, so this clip can’t be made.`;
  }
};

const tagOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : null;

const messageOf = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'message' in error &&
  typeof error.message === 'string'
    ? error.message
    : null;

export const clipProblemOf = (error: unknown, computerName: string) => {
  switch (tagOf(error)) {
    case 'NotReady':
      return messageOf(error) ?? 'This video isn’t ready for clips yet.';
    case 'ClipFailed':
      return messageOf(error) ?? 'The clip couldn’t be made.';
    case 'VideoNotFound':
      return `This video isn’t on ${computerName} any more.`;
    default:
      return `Couldn’t reach ${computerName}, so the clip wasn’t made.`;
  }
};

export const isInside = (
  spans: ReadonlyArray<{ readonly start: number; readonly end: number }>,
  time: number,
) => spans.some(({ start, end }) => time >= start && time < end);
