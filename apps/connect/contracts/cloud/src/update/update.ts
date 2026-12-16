import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export const UPDATE_PATH = '/update/';

export const UpdatePayload = Schema.Struct({ restart: Schema.Boolean });
export type UpdatePayload = typeof UpdatePayload.Type;

export const HeldPlugin = Schema.Struct({
  plugin: Schema.String,
  why: Schema.String,
});

export const Updated = Schema.Struct({
  switched: Schema.Array(Schema.String),
  held: Schema.Array(HeldPlugin),
  restarts: Schema.Boolean,
});
export type Updated = typeof Updated.Type;

export class UpdateFailed extends Schema.TaggedError<UpdateFailed>()(
  'UpdateFailed',
  { why: Schema.String },
) {}

export const UpdateApi = RpcGroup.make(
  Rpc.make('Update', {
    payload: UpdatePayload,
    success: Updated,
    error: UpdateFailed,
  }),
);
