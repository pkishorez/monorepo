import { Schema } from 'effect';
import { McpSchema } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const OneTool = { appId: Schema.String, tool: Schema.String };

export const CardsCalls = RpcGroup.make(
  Rpc.make('Page', {
    payload: OneTool,
    success: Schema.Struct({ html: Schema.NullOr(Schema.String) }),
    error: Refused,
  }),
  Rpc.make('Call', {
    payload: {
      ...OneTool,
      args: Schema.Record(Schema.String, Schema.Unknown),
    },
    success: McpSchema.CallToolResult,
    error: Refused,
  }),
).prefix('Cards.');
