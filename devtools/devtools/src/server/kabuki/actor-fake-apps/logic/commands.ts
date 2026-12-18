import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';

import { RecentFakeAppSchema } from '../../../rpc/contract/index.js';
import { RecentApps } from '../../services/recent-apps/contract/index.js';

export const remember = Command.make('remember', {
  args: Schema.Struct({ recent: Schema.Array(RecentFakeAppSchema) }),
  run: ({ recent }) =>
    Effect.flatMap(RecentApps, (apps) => apps.keep(recent)).pipe(
      Effect.as({ _tag: 'Remembered' as const }),
    ),
});
