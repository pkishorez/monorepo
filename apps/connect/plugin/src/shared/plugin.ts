import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup, type RpcSchema } from 'effect/rpc';
import type { Runner } from '@kestack/connect-protocol/heartbeat';
import {
  type KeyName,
  type Risk,
  RISK_META,
} from '@kestack/connect-protocol/agent';
import type { Permissions } from '@kestack/connect-protocol/package';
import type { IDBTableSource } from '@kestack/std-toolkit/db/idb';
import type { Action, AnyAction, Fields, StreamAction } from './action.js';

export type PluginTable = IDBTableSource<any>;

type PayloadOf<I> = [I] extends [Fields]
  ? Schema.Struct<I>
  : typeof Schema.Void;

type ParamsOf<I> = [I] extends [Fields]
  ? Schema.Struct<I>
  : typeof Tool.EmptyParams;

export type RpcOf<A> =
  A extends Action<infer N, infer I, infer O, infer E, infer F>
    ? F extends 'mcp'
      ? never
      : Rpc.Rpc<N, PayloadOf<I>, O, E>
    : A extends StreamAction<infer N, infer I, infer O, infer E>
      ? Rpc.Rpc<N, PayloadOf<I>, RpcSchema.Stream<O, E>, typeof Schema.Never>
      : never;

export type ToolOf<A> =
  A extends Action<infer N, infer I, infer O, infer E, infer F>
    ? F extends 'rpc'
      ? never
      : Tool.Tool<
          N,
          {
            readonly parameters: ParamsOf<I>;
            readonly success: O;
            readonly failure: E;
            readonly failureMode: 'error';
          },
          never
        >
    : never;

export type ToolsOf<A> = {
  readonly [T in ToolOf<A> as T['name']]: T;
};

export interface Definition<
  A extends AnyAction = AnyAction,
  T extends PluginTable = PluginTable,
> {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly minCli: string;
  readonly reach: 'all' | undefined;
  readonly takesLinks: boolean;
  readonly runs: ReadonlyArray<Runner>;
  readonly permissions: Permissions;
  readonly tables: ReadonlyArray<T>;
  readonly actions: ReadonlyArray<A>;
  readonly rpc: RpcGroup.RpcGroup<RpcOf<A>>;
  readonly toolkit: Toolkit.Toolkit<ToolsOf<A>>;
  readonly tools: ReadonlyArray<ToolSummary>;
}

export interface ToolSummary {
  readonly name: string;
  readonly about: string;
  readonly changes: boolean;
  readonly confirm: boolean;
  readonly risk: Risk;
}

export type AnyDefinition = Definition<any, any>;

export type ActionsOf<D> = D extends Definition<infer A, any> ? A : never;

export type TableNameOf<D> =
  D extends Definition<any, infer T> ? T['meta']['logicalName'] : never;

const toRpc = (action: AnyAction): Rpc.Any =>
  Rpc.make(action.name, {
    ...(action.input === undefined ? {} : { payload: action.input }),
    success: action.output,
    error: action.error,
    ...(action._tag === 'Stream' ? { stream: true } : {}),
  });

const toTool = (action: Action): Tool.Any =>
  Tool.make(action.name, {
    description: action.about ?? action.name,
    parameters:
      action.input === undefined
        ? Tool.EmptyParams
        : Schema.Struct(action.input),
    success: action.output,
    failure: action.error,
  })
    .annotate(Tool.Readonly, action.kind === 'query')
    .annotate(Tool.Destructive, action.risk === 'danger')
    .annotate(Tool.Meta, { [RISK_META]: action.risk });

const reachesRpc = (action: AnyAction) => action.for !== 'mcp';

const reachesMcp = (action: AnyAction): action is Action =>
  action._tag === 'Action' && action.for !== 'rpc';

const unique = (actions: ReadonlyArray<AnyAction>) => {
  const names = actions.map(({ name }) => name);
  const twice = names.find((name, at) => names.indexOf(name) !== at);
  if (twice !== undefined)
    throw new Error(`Two actions are named ${twice}: each name is a key`);
};

const ANYWHERE = ['process', 'docker'] as const;

const permissionsOf = (asked: {
  readonly keys?: ReadonlyArray<KeyName>;
  readonly agents?: boolean;
  readonly files?: boolean;
  readonly network?: boolean;
}): Permissions => ({
  ...(asked.keys === undefined || asked.keys.length === 0
    ? {}
    : { keys: [...new Set(asked.keys)] }),
  ...(asked.agents === true ? { agents: true } : {}),
  ...(asked.files === true ? { files: true } : {}),
  ...(asked.network === true ? { network: true } : {}),
});

const define = <
  const A extends ReadonlyArray<AnyAction>,
  const T extends ReadonlyArray<PluginTable> = readonly [],
>(definition: {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly minCli: string;
  readonly tables?: T;
  readonly actions: A;
  readonly reach?: 'all';
  readonly takesLinks?: true;
  readonly runs?: readonly [Runner, ...ReadonlyArray<Runner>];
  readonly keys?: ReadonlyArray<KeyName>;
  readonly agents?: boolean;
  readonly files?: boolean;
  readonly network?: boolean;
}): Definition<A[number], T[number]> => {
  unique(definition.actions);
  const mcp = definition.actions.filter(reachesMcp);
  return {
    name: definition.name,
    title: definition.title,
    about: definition.about,
    minCli: definition.minCli,
    reach: definition.reach,
    takesLinks: definition.takesLinks === true,
    runs: definition.runs ?? ANYWHERE,
    permissions: permissionsOf(definition),
    tables: definition.tables ?? [],
    actions: definition.actions,
    rpc: RpcGroup.make(
      ...definition.actions.filter(reachesRpc).map(toRpc),
    ) as unknown as RpcGroup.RpcGroup<RpcOf<A[number]>>,
    toolkit: Toolkit.make(...mcp.map(toTool)) as unknown as Toolkit.Toolkit<
      ToolsOf<A[number]>
    >,
    tools: mcp.map((action) => ({
      name: action.name,
      about: action.about ?? action.name,
      changes: action.changes,
      confirm: action.confirm,
      risk: action.risk,
    })),
  };
};

export const Plugin = { define } as const;
