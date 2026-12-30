import { Effect } from 'effect';
import {
  MoveRefused,
  type PossibleMove,
} from '../../../../rpc/session/contract/index.ts';
import { endingWith } from './ids.ts';

export const movesText = (moves: ReadonlyArray<PossibleMove>) =>
  moves.length === 0
    ? 'no Moves: nothing can happen from here, or the app runs no FakeWorld'
    : moves
        .map(({ id, name, about, steps }) =>
          [
            `${id}  ${name}${about === null ? '' : `: ${about}`}`,
            ...steps.map(({ label }) => `  ${label}`),
          ].join('\n'),
        )
        .join('\n');

export const moveNamed = (
  moves: ReadonlyArray<PossibleMove>,
  given: string,
) => {
  const found = endingWith(moves, given);
  return found.length === 1
    ? Effect.succeed(found[0]!)
    : Effect.fail(
        new MoveRefused({
          id: given,
          at: null,
          reason:
            found.length === 0
              ? `It cannot happen now; what can: ${moves.map(({ id }) => id).join(', ') || 'nothing'}`
              : `${found.length} Moves end with ${given}: give the whole id, one of ${found.map(({ id }) => id).join(', ')}`,
        }),
      );
};
