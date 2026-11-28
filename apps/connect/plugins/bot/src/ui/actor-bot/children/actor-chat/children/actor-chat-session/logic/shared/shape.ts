import { Schema } from 'effect';
import type { Session } from '../../../../../../../../server/rpc/bot/contract/index.ts';

export const ChatSessionProps = Schema.Struct({
  computer: Schema.String,
  session: Schema.String,
});
export type ChatSessionProps = typeof ChatSessionProps.Type;

export type ChatSessionData = {
  readonly model: {
    readonly rows: ReadonlyArray<{ readonly row: Session }>;
    readonly status: 'loading' | 'ready' | 'failed';
    readonly problem: string | null;
    readonly neverSynced: ReadonlyArray<string>;
  };
};
