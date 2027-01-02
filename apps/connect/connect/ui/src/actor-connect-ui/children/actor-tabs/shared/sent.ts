import { Effect } from 'effect';
import { SentMessages } from '../../../../replica/index.ts';

export const sentMessages = Effect.map(SentMessages.effect.snapshot, (all) =>
  all.flatMap((one) => (one.status === 'unreadable' ? [] : [one.args])),
);

export const isSent = (promptId: string) =>
  Effect.map(sentMessages, (all) =>
    all.some((one) => one.promptId === promptId),
  );
