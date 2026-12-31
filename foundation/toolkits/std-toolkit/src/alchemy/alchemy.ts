import { Layer } from 'effect';
import * as Provider from 'alchemy/Provider';
import { TableCheck, TableCheckProvider } from './dynamodb/index.js';
import { retired, retiredProviders } from './retired/index.js';
import { Providers } from './shared/collection/index.js';

/**
 * Every std-toolkit resource type, with the retired ones kept so Alchemy can
 * delete them.
 *
 * Provide AWS's providers to it for `DynamoDB.setup`.
 */
export const providers = () =>
  Layer.effect(Providers, Provider.collection([TableCheck, ...retired])).pipe(
    Layer.provideMerge(TableCheckProvider()),
    Layer.provideMerge(retiredProviders()),
  );
