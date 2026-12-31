import { Layer, Schema } from 'effect';
import { McpServer, Tool, Toolkit } from 'effect/ai';
import { MemorySeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { Server } from '../../../actor-server/index.ts';
import { NotDone, orNotDone } from './not-done.ts';

const MemoryTools = Toolkit.make(
  Tool.make('remember', {
    description:
      'Keep one short fact or wish of the User in mind in every chat on this computer. Only when they ask for it, or clearly say how things should always be.',
    parameters: Schema.Struct({
      text: Schema.String.annotate({
        description: 'One sentence that makes sense on its own.',
      }),
    }),
    success: MemorySeen,
    failure: NotDone,
  }).annotate(Tool.Destructive, false),
  Tool.make('forget', {
    description: 'Forget something you remember.',
    parameters: Schema.Struct({
      memoryId: Schema.String.annotate({
        description: 'Its memoryId, as your instructions list it.',
      }),
    }),
    success: MemorySeen,
    failure: NotDone,
  }).annotate(Tool.Destructive, false),
);

export const memoryTools = (server: LiveInstance<typeof Server>) => {
  const { memories } = server.children.assistant.children;
  return McpServer.toolkit(MemoryTools).pipe(
    Layer.provide(
      MemoryTools.toLayer({
        remember: ({ text }) =>
          orNotDone(
            memories.operations.remember({
              memoryId: crypto.randomUUID(),
              text,
            }),
          ),
        forget: (one) => orNotDone(memories.operations.forget(one)),
      }),
    ),
  );
};
