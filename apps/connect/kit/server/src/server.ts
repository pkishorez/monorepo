import {
  Context,
  Effect,
  Layer,
  type Schema,
  type Scope,
  Stream,
} from 'effect';
import { McpProtocol, McpServer, type Toolkit } from 'effect/ai';
import { MCP_PATH } from '@kestack/connect-plugin-contract/server';
import type { StdTableService } from '@kestack/std-toolkit/db';
import type {
  Action,
  ActionsOf,
  AnyDefinition,
  Fields,
  PluginTable,
  StreamAction,
  TableNameOf,
} from '@kestack/connect-plugin-contract';
import type { Check } from './checks.js';
import {
  Apps,
  type AppsService,
  Caller,
  Files,
  type FilesService,
  Models,
  type ModelsService,
  PluginCannotRun,
  Status,
  type StatusService,
  Tables,
  type TablesService,
} from './services.js';

export type KitServices<D> =
  | Tables
  | Files
  | Status
  | Apps
  | Models
  | StdTableService<TableNameOf<D>>;

type InputOf<I> = [I] extends [Fields] ? Schema.Struct<I>['Type'] : void;

export type Handler<X, R> =
  X extends StreamAction<any, infer I, infer O, infer E>
    ? (input: InputOf<I>) => Stream.Stream<O['Type'], E['Type'], R>
    : X extends Action<any, infer I, infer O, infer E, any>
      ? (input: InputOf<I>) => Effect.Effect<O['Type'], E['Type'], R>
      : never;

export type Handlers<D, R> = {
  readonly [N in ActionsOf<D>['name']]: Handler<
    Extract<ActionsOf<D>, { readonly name: N }>,
    R
  >;
};

type AnyHandler = (
  input: unknown,
) =>
  | Effect.Effect<unknown, unknown, unknown>
  | Stream.Stream<unknown, unknown, unknown>;

export interface PluginServer<
  D extends AnyDefinition = AnyDefinition,
  S = any,
> {
  readonly definition: D;
  readonly checks: ReadonlyArray<Check>;
  readonly layer: Layer.Layer<any, any, any>;
  readonly services: Layer.Layer<S, any, any>;
  readonly handlers: Readonly<Record<string, AnyHandler>>;
}

export const server = <
  D extends AnyDefinition,
  ROut = never,
  LE = never,
  SOut = never,
  SE = never,
>(
  definition: D,
  options: {
    readonly checks?: ReadonlyArray<Check>;
    readonly services?: Layer.Layer<SOut, SE, KitServices<NoInfer<D>>>;
    readonly layer?: Layer.Layer<
      ROut,
      LE,
      KitServices<NoInfer<D>> | NoInfer<SOut>
    >;
    readonly handlers: Handlers<
      NoInfer<D>,
      KitServices<NoInfer<D>> | Caller | NoInfer<ROut> | NoInfer<SOut>
    >;
  },
): PluginServer<D, SOut> => ({
  definition,
  checks: options.checks ?? [],
  layer: (options.layer ?? Layer.empty) as Layer.Layer<any, any, any>,
  services: (options.services ?? Layer.empty) as Layer.Layer<SOut, any, any>,
  handlers: options.handlers as unknown as Record<string, AnyHandler>,
});

const undeclared = (name: string) =>
  new PluginCannotRun({
    why: `Its table ${name} is not among the tables Plugin.define declares, so its stored shape cannot be checked before an update`,
  });

const guarded = (
  definition: AnyDefinition,
  tables: TablesService,
): TablesService => ({
  open: (source) =>
    definition.tables.some(
      (each: PluginTable) => each.meta.logicalName === source.meta.logicalName,
    )
      ? tables.open(source)
      : Effect.fail(undeclared(source.meta.logicalName)),
});

export interface KitParts {
  readonly tables: TablesService;
  readonly files: FilesService;
  readonly status: StatusService;
  readonly apps: AppsService;
  readonly models: ModelsService;
}

export const started = (
  plugin: PluginServer,
  parts: KitParts,
  services: Layer.Layer<any, any, any> = plugin.services,
): Effect.Effect<Context.Context<any>, unknown, Scope.Scope> =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const tables = guarded(plugin.definition, parts.tables);
    let context: Context.Context<any> = Context.make(Tables, tables).pipe(
      Context.add(Files, parts.files),
      Context.add(Status, parts.status),
      Context.add(Apps, parts.apps),
      Context.add(Models, parts.models),
    );
    for (const table of plugin.definition.tables as ReadonlyArray<PluginTable>)
      context = Context.merge(context, yield* tables.open(table));
    const made = yield* Layer.buildWithScope(
      plugin.layer.pipe(Layer.provideMerge(services)),
      scope,
    ).pipe(Effect.provideContext(context));
    return Context.merge(context, made);
  });

const YOU = { _tag: 'You' } as const;

const answering =
  (handler: AnyHandler, context: Context.Context<any>) => (input: unknown) => {
    const asked = handler(input);
    const given = Context.add(context, Caller, YOU);
    return Stream.isStream(asked)
      ? Stream.provideContext(asked, given)
      : Effect.provideContext(asked, given);
  };

const namesFor = (definition: AnyDefinition, test: (action: any) => boolean) =>
  (definition.actions as ReadonlyArray<Action | StreamAction>)
    .filter(test)
    .map(({ name }) => name);

const answersOf = (
  plugin: PluginServer,
  context: Context.Context<any>,
  names: ReadonlyArray<string>,
) =>
  Object.fromEntries(
    names.map((name) => [name, answering(plugin.handlers[name]!, context)]),
  );

export const rpcHandlers = (
  plugin: PluginServer,
  context: Context.Context<any>,
): Layer.Layer<any> =>
  plugin.definition.rpc.toLayer(
    answersOf(
      plugin,
      context,
      namesFor(plugin.definition, (action) => action.for !== 'mcp'),
    ) as never,
  ) as Layer.Layer<any>;

export const toolNames = (plugin: PluginServer) =>
  namesFor(
    plugin.definition,
    (action) => action._tag === 'Action' && action.for !== 'rpc',
  );

export const toolHandlers = (
  plugin: PluginServer,
  context: Context.Context<any>,
): Layer.Layer<any> =>
  plugin.definition.toolkit.toLayer(
    answersOf(plugin, context, toolNames(plugin)) as never,
  ) as Layer.Layer<any>;

export const mcpRoutes = (plugin: PluginServer, handlers: Layer.Layer<any>) =>
  McpServer.toolkit(plugin.definition.toolkit as Toolkit.Toolkit<any>).pipe(
    Layer.provide(handlers),
    Layer.provideMerge(
      McpServer.layerHttp({
        name: plugin.definition.name,
        version: '1',
        instructions: plugin.definition.about,
        path: MCP_PATH,
        protocols: [
          McpProtocol.v2026_07_28,
          McpProtocol.v2025_11_25,
          McpProtocol.v2025_06_18,
          McpProtocol.v2025_03_26,
        ],
        allowSessionTermination: true,
      }),
    ),
  );
