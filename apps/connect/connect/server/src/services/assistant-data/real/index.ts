import { Cause, Effect, Layer, Stream } from 'effect';
import { Database } from '@kestack/cli-platform';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { connectServerTable } from '../../../db/index.ts';
import { AssistantData, NotKept } from '../contract/index.ts';
import { assistantDataOn } from '../shared/index.ts';

const nothingKept = (cause: Cause.Cause<unknown>) => {
  const why = Effect.fail(
    new NotKept({
      message: `Connect could not open its data on this Computer: ${Cause.squash(cause)}`,
    }),
  );
  return Layer.succeed(AssistantData)({
    agents: why,
    keepAgent: () => why,
    chats: why,
    keepChat: () => why,
    forgetChat: () => why,
    forgetMessages: () => why,
    schedules: why,
    keepSchedule: () => why,
    forgetSchedule: () => why,
    memories: why,
    keepMemory: () => why,
    forgetMemory: () => why,
    say: () => why,
    messages: () => Stream.fromEffect(why),
  });
};

export const databaseAssistantDataLayer = (file: string) =>
  assistantDataOn(
    Layer.unwrap(
      Effect.gen(function* () {
        const table = SQLite.bind(connectServerTable, {
          database: yield* (yield* Database).open(file),
          mode: 'persistent',
        });
        yield* table.setup;
        return table.layer;
      }),
    ),
  ).pipe(Layer.catchCause(nothingKept));
