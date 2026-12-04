import { Clock, Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SessionState } from '../../../contract/index.ts';
import { records, sessions } from '../../db/index.ts';
import { Prompt, recordOf, Status } from './shared/index.ts';

const STATE: Readonly<Record<Status, SessionState>> = {
  completed: 'idle',
  cancelled: 'cancelled',
  failed: 'failed',
};

export const keepPrompt = Command.make('keepPrompt', {
  args: Schema.Struct({ session: Schema.String, prompt: Prompt }),
  run: ({ session, prompt }) =>
    Effect.gen(function* () {
      const record = yield* records.append(session, 'code', recordOf(prompt));
      yield* sessions.update(session, {
        state: 'running',
        needsYou: false,
        activeAt: record.at,
      });
      return { _tag: 'PromptKept' as const, session, record: record.id };
    }),
});

export const finish = Command.make('finish', {
  args: Schema.Struct({
    session: Schema.String,
    status: Status,
    why: Schema.NullOr(Schema.String),
  }),
  run: ({ session, status, why }) =>
    Effect.gen(function* () {
      if ((yield* sessions.get(session)) === null)
        return { _tag: 'Finished' as const, session };
      if (why !== null)
        yield* records.append(session, 'code', { type: 'error', message: why });
      yield* sessions.update(session, {
        state: STATE[status],
        needsYou: false,
        activeAt: yield* Clock.currentTimeMillis,
      });
      return { _tag: 'Finished' as const, session };
    }),
});
