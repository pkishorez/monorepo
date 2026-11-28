import { Schema } from 'effect';
import type { Message } from '../../../../../../../../server/rpc/bot/contract/index.ts';

export const ChatMessagesProps = Schema.Struct({
  computer: Schema.String,
  session: Schema.String,
});
export type ChatMessagesProps = typeof ChatMessagesProps.Type;

export type ChatMessagesData = {
  readonly model: {
    readonly rows: ReadonlyArray<{ readonly row: Message }>;
    readonly status: 'loading' | 'ready' | 'failed';
    readonly problem: string | null;
    readonly neverSynced: ReadonlyArray<string>;
  };
};
