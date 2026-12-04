import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectUiHost } from '@kestack/connect-plugin/ui';
import { ConfirmArgs } from './shared/index.ts';

export const confirmRemove = Command.make('confirmRemove', {
  args: ConfirmArgs,
  run: ({ name }) =>
    Effect.gen(function* () {
      const host = yield* ConnectUiHost;
      const sure = yield* host.confirm({
        title: `Delete “${name}”?`,
        body: 'Every day you ticked off goes with it, on every device. This cannot be undone.',
        confirm: 'Delete habit',
        destructive: true,
      });
      return { _tag: 'RemoveAnswered' as const, name, sure };
    }),
});
