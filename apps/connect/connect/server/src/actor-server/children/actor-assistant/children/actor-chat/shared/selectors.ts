import type { InstanceOf } from '@kestack/kabuki/types';
import { isAtRest } from '../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';

type Here = Pick<InstanceOf<typeof ChatShape>, 'model' | 'props'>;

export const begun = (
  { begun: before, handed }: Here['model'],
  promptId: string,
) => ({
  model: {
    begun: [...before, promptId],
    handed: handed.filter((one) => one !== promptId),
  },
  emit: { _tag: 'PromptBegun', promptId } as const,
});

export const allUnsent = ({ model, props }: Here) =>
  props.prompts.filter(
    ({ promptId }) =>
      !model.begun.includes(promptId) && !model.handed.includes(promptId),
  );

export const unsent = (here: Here) => allUnsent(here)[0];

export const nextTaken = ({ model, props }: Here) =>
  props.prompts.find(({ promptId }) => promptId === model.handed[0]);

export const isReplying = ({ model, props: { session } }: Here) =>
  model.handed.length > 0 ||
  session?.status === 'starting' ||
  session?.status === 'working' ||
  session?.status === 'waiting';

export const isResting = ({ model, props }: Here) =>
  model.handed.length === 0 && isAtRest(props.session);

export const isInterrupted = ({ model }: Pick<Here, 'model'>) =>
  model.stops > model.stopped || model.replies.length > 0;

export const isAsked = (here: Here) =>
  isInterrupted(here) || unsent(here) !== undefined;
