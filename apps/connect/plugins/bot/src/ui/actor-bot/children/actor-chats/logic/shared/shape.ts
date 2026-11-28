import { Schema } from 'effect';
import type { Session } from '../../../../../../server/rpc/bot/contract/index.ts';

export const ChatsProps = Schema.Struct({
  computers: Schema.Array(Schema.String),
});
export type ChatsProps = typeof ChatsProps.Type;

export type Chat = Session & { readonly computer: string };

export type ChatsData = {
  readonly props: ChatsProps;
  readonly model: {
    readonly rows: ReadonlyArray<{ readonly row: Chat }>;
    readonly status: 'loading' | 'ready' | 'failed';
    readonly problem: string | null;
    readonly neverSynced: ReadonlyArray<string>;
  };
};
