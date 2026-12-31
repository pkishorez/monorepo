import { Effect, Layer } from 'effect';
import { Resource, type ResourceClass } from 'alchemy';
import * as Provider from 'alchemy/Provider';

type Retired<Type extends string> = Resource<
  Type,
  Record<string, unknown>,
  Record<string, unknown>
>;

const DeployGuard = Resource<Retired<'StdToolkit.DeployGuard'>>(
  'StdToolkit.DeployGuard',
);

const SnapshotGuard = Resource<Retired<'StdToolkit.SnapshotGuard'>>(
  'StdToolkit.SnapshotGuard',
);

const D1Table = Resource<Retired<'StdToolkit.D1.Table'>>('StdToolkit.D1.Table');

const SnapshotRecord = Resource<Retired<'StdToolkit.DynamoDB.SnapshotRecord'>>(
  'StdToolkit.DynamoDB.SnapshotRecord',
);

const retiredProvider = <Type extends string>(
  resource: ResourceClass<Retired<Type>>,
) =>
  Provider.succeed(resource, {
    diff: () => Effect.succeed({ action: 'noop' as const }),
    reconcile: () =>
      Effect.die(
        new Error(
          `std-toolkit: ${resource.Type} is retired. D1.setup and DynamoDB.setup prepare a table at deploy (ADR 0021); a stage only deletes the ones it still holds.`,
        ),
      ),
    delete: () => Effect.void,
    read: ({ output }) => Effect.succeed(output),
  });

export const retired = [DeployGuard, SnapshotGuard, D1Table, SnapshotRecord];

export const retiredProviders = () =>
  Layer.mergeAll(
    retiredProvider(DeployGuard),
    retiredProvider(SnapshotGuard),
    retiredProvider(D1Table),
    retiredProvider(SnapshotRecord),
  );
