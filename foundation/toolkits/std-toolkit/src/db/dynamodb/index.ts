export { checkParts, DynamoDB, openDynamoTable } from './dynamodb.js';
export { DynamoDBNativeError } from './setup/index.js';
export { MigrationFailed } from '../migrations/index.js';
export { SetupRefused } from '../std-table/index.js';

export type {
  DynamoDBConfig,
  DynamoDBDatabase,
  DynamoDBDatabaseConfig,
  DynamoDBSetupConfig,
  DynamoDBTableConfig,
} from './dynamodb.js';
export type {
  DynamoIndexKeys,
  DynamoTableKeys,
  DynamoTableTopology,
} from './setup/index.js';
