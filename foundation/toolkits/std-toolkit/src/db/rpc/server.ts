import { Context, Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import type {
  PhysicalTable,
  StorageTable,
  TableStorage,
} from '../migrations/index.js';
import {
  OperationFailure,
  SnapshotEntities,
  splitVersionedName,
  StdTableService,
  type ContractFailure,
  type SetupRefused,
  type StdTableContract,
} from '../std-table/index.js';
import { group } from './group.js';
import type { Failure } from './group.js';

const refused = () =>
  new OperationFailure({ cause: 'No access to this table' });

const reply = <A>(op: Effect.Effect<A, ContractFailure | SetupRefused>) =>
  Effect.mapError(op, (error): Failure =>
    error._tag === 'ConditionFailure' ? error : { _tag: 'OperationFailure' },
  );

interface Prepared {
  readonly name: string;
  readonly version: number;
  readonly contract: StdTableContract;
}

/** Serves one table whose setup and migrations belong to the host. */
export const prepared = <Name extends string>(
  table: StorageTable<Name>,
  layer: Layer.Layer<StdTableService<Name>>,
) =>
  Effect.map(Layer.build(layer), (context): Prepared => {
    const { logicalName } = table.meta;
    return {
      ...splitVersionedName(logicalName),
      contract: Context.get(context, StdTableService(logicalName)).contract,
    };
  });

/** Build one set of handlers per storage owner. */
export const handlers = (
  storage: TableStorage | Effect.Effect<Prepared, never, Scope.Scope>,
) =>
  group.toLayer(
    Effect.gen(function* () {
      const host = yield* Effect.isEffect(storage)
        ? storage
        : Effect.succeed(storage);
      const tables = new Map<string, PhysicalTable>();
      const dynamic = <A>(
        name: string,
        run: (
          table: PhysicalTable,
        ) => Effect.Effect<A, ContractFailure | SetupRefused>,
      ) => {
        const table = tables.get(name);
        return table ? run(table) : Effect.fail(refused());
      };
      const use = <A>(
        { name, snapshot }: { name: string; snapshot: boolean },
        run: (contract: StdTableContract) => Effect.Effect<A, ContractFailure>,
      ) => {
        if ('contract' in host)
          return reply(
            host.name === name ? run(host.contract) : Effect.fail(refused()),
          );
        return reply(
          dynamic(name, (t) => run(snapshot ? t.snapshot : t.contract)),
        );
      };
      return group.of({
        'StdTable.Open': (layout) => {
          if ('contract' in host)
            return reply(
              host.name === layout.logicalName &&
                host.version === (layout.version ?? 1)
                ? Effect.succeed('prepared' as const)
                : Effect.fail(refused()),
            );
          return reply(
            Effect.map(host.open(layout), (table) => {
              tables.set(layout.logicalName, table);
              return 'dynamic' as const;
            }),
          );
        },
        'StdTable.Reconcile': ({ name }) =>
          reply(dynamic(name, (t) => t.reconcile)),
        'StdTable.Wipe': ({ name, entity, expected }) =>
          reply(
            dynamic(name, (t) =>
              t.wipe({
                entity: entity ?? SnapshotEntities.snapshot.name,
                updated: expected ?? undefined,
              }),
            ),
          ),
        'StdTable.GetItem': (req) =>
          use(req, (t) =>
            t.getItem(
              req.key,
              req.consistent === undefined
                ? {}
                : { consistent: req.consistent },
            ),
          ),
        'StdTable.QueryItems': (req) =>
          use(req, (t) => t.queryItems(req.query)),
        'StdTable.ScanItems': (req) => use(req, (t) => t.scanItems(req.scan)),
        'StdTable.WriteItem': (req) => use(req, (t) => t.writeItem(req.put)),
        'StdTable.TransactWriteItems': (req) =>
          use(req, (t) => t.transactWriteItems(req.items)),
        'StdTable.HardDeleteItem': (req) =>
          use(req, (t) => t.hardDeleteItem(req.key)),
        'StdTable.HardDeleteEntityItems': (req) =>
          use(req, (t) => t.hardDeleteEntityItems(req.entity)),
        'StdTable.HardDeleteAllItems': (req) =>
          use(req, (t) => t.hardDeleteAllItems()),
      });
    }),
  );
