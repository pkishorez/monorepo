import type { InstanceOf } from '@kestack/kabuki/types';

import { answerOf } from '../../../replica/index.js';
import type { MonoverseShape } from './shape.js';

type Data = Pick<InstanceOf<typeof MonoverseShape>, 'model' | 'data'>;

export const projectOf = ({ model: { place, picked }, data }: Data) =>
  place.project === null
    ? null
    : picked?.id === place.project
      ? picked
      : (answerOf(data.projects).value?.projects.find(
          ({ id }) => id === place.project,
        ) ?? null);

export const isFinding = (held: Data): boolean =>
  held.model.place.project !== null &&
  projectOf(held) === null &&
  answerOf(held.data.projects).waiting;
