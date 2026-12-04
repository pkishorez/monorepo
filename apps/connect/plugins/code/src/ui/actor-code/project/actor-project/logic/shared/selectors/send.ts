import { blockLineOf } from '../../../../../logic/shared/index.ts';
import type { Unnamed } from '../index.ts';
import {
  blockOfProject,
  choiceOf,
  type Data,
  placeOfProject,
  titlesOf,
} from './page.ts';
import { gitOf, whereOf, whereProblemOf } from './where.ts';

export const startOf = (data: Data, text: string): Unnamed | null => {
  const choice = choiceOf(data);
  const where = whereOf(data.model.where, gitOf(data));
  if (choice === null || where === null || text.trim() === '') return null;
  const { harness, ...settings } = choice;
  return {
    where,
    confirmed: false,
    harness,
    settings,
    text,
    attachments: data.model.attachments,
  };
};

export const startingOf = ({ model }: Data) =>
  model.sending?._tag === 'Starting' ? [model.sending.start.id] : [];

export const isSending = ({ model }: Data) => model.sending !== null;

export const stepsOf = ({ model }: Data) =>
  model.sending?._tag === 'Starting' ? model.sending.steps : null;

export const reasonOf = (data: Data) => {
  const block = blockOfProject(data);
  if (block !== null) return blockLineOf(block, placeOfProject(data));
  return whereProblemOf(data, gitOf(data));
};

export const askingOf = (data: Data) => {
  const sending = data.model.sending;
  return sending?._tag === 'Confirming'
    ? {
        branch: sending.branch,
        titles: titlesOf(data, sending.sessions),
      }
    : null;
};
