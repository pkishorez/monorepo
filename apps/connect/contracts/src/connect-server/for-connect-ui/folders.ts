import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AgentKind } from './agents.ts';
import { Refused } from './refused.ts';

const AppFound = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  buildsWith: Schema.String,
  output: Schema.String,
});

export const FoundFolder = Schema.Struct({
  name: Schema.String,
  path: Schema.String,
  kind: Schema.TaggedUnion({
    Plain: {},
    App: { app: AppFound },
    Unready: { missing: Schema.String },
    Agent: { agent: AgentKind },
  }),
});

export const FolderList = Schema.Struct({
  path: Schema.String,
  home: Schema.String,
  folders: Schema.Array(FoundFolder),
});

export const LookingFor = Schema.Literals(['Apps', 'Agents']);

export const FoldersCalls = RpcGroup.make(
  Rpc.make('Get', {
    payload: {
      path: Schema.NullOr(Schema.String),
      lookingFor: LookingFor,
    },
    success: FolderList,
    error: Refused,
  }),
).prefix('Folders.');

export type AppFound = typeof AppFound.Type;
export type FolderList = typeof FolderList.Type;
export type LookingFor = typeof LookingFor.Type;
export type FoundFolder = typeof FoundFolder.Type;
