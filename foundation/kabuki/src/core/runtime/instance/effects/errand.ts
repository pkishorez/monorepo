import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { RUN } from '../../../actor/index.ts';
import type { Command } from '../../../actor/index.ts';
import type { Own } from './host.ts';
import type { CommandStatus } from './status.ts';

const isMessage = Schema.is(Schema.Struct({ _tag: Schema.String }));

export const runCommands = (
  commands: ReadonlyArray<unknown>,
  own: Own,
  scope: Scope.Scope,
  running: Set<CommandStatus>,
) => {
  for (const { name, args, [RUN]: run } of commands as ReadonlyArray<
    Command<unknown>
  >) {
    const status: CommandStatus = { name, args, since: own.now() };
    running.add(status);
    const fiber = own.fork(
      scope,
      `command ${name}`,
      { kind: 'command', instance: own.path, name },
      Effect.flatMap(run, (result) =>
        isMessage(result) ? own.self.send(result) : Effect.void,
      ),
    );
    fiber.addObserver(() => void running.delete(status));
  }
};
