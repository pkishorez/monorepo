import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { LocalAppsMade } from '../../../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import type { LocalAppsShape } from './shape.ts';

export const lookAgain = (self: SelfOf<typeof LocalAppsShape>) =>
  self.get.pipe(
    Effect.flatMap(({ props }) =>
      LocalAppsMade.effect.latest({ at: reachOf(props) }),
    ),
    Effect.ignore,
  );
