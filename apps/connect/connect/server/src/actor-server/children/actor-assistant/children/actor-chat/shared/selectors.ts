import type { InstanceOf } from '@kestack/kabuki/types';
import type { ChatShape } from '../shape.ts';

type Here = Pick<InstanceOf<typeof ChatShape>, 'model' | 'props'>;

export const allUnsent = ({ model, props }: Here) =>
  props.prompts.filter(({ promptId }) => !model.begun.includes(promptId));

export const unsent = (here: Here) => allUnsent(here)[0];

export const isInterrupted = ({ model }: Pick<Here, 'model'>) =>
  model.stops > model.stopped || model.replies.length > 0;

export const isAsked = (here: Here) =>
  isInterrupted(here) || unsent(here) !== undefined;
