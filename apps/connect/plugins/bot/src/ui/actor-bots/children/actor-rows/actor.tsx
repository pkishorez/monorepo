import { Duration, Effect } from 'effect';
import { Plugin } from '@kestack/connect-plugin/ui';
import { BotPlugin } from '../../../../plugin.ts';
import {
  ApprovalsOn,
  BotsOn,
  init,
  RowsShape,
  SessionsOn,
  updates,
  workers,
} from './logic/index.ts';

const STATUS_EVERY = Duration.seconds(30);

export const Rows = RowsShape.build({
  init,
  on: updates,
  workers,
  data: {
    bots: BotsOn.follow(({ model }) => ({ computer: model.computer })),
    sessions: SessionsOn.follow(({ model }) => ({ computer: model.computer })),
    approvals: ApprovalsOn.follow(({ model }) => ({
      computer: model.computer,
    })),
    status: {
      args: ({ model }) => ({ computer: model.computer }),
      read: ({ args, set }) =>
        Effect.forever(
          Plugin.client(BotPlugin)
            .on(args.computer)
            .status()
            .pipe(
              Effect.flatMap(set),
              Effect.ignore,
              Effect.andThen(Effect.sleep(STATUS_EVERY)),
            ),
        ),
    },
  },
});
