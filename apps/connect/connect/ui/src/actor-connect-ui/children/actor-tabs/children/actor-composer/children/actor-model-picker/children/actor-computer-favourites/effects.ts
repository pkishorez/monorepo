import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { ConnectServer } from '../../../../../../../../../services/connect-server/contract/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import type { ComputerFavouritesShape } from './shape.ts';

export const askWhatIsLeft = (
  self: SelfOf<typeof ComputerFavouritesShape>,
  agentId: string,
) =>
  Effect.gen(function* () {
    const at = reachOf((yield* self.get).props);
    if (at !== null) yield* (yield* ConnectServer).agents.check(at, agentId);
  }).pipe(Effect.ignore({ log: true }));
