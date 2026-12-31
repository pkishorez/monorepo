export { DynamoDBClientError } from './client-error.js';
export { makeDynamoDBClient } from './client.js';
export type {
  AttributeValue,
  BatchWriteItemOutput,
  CreateTableInput,
  GetItemOutput,
  KeySchemaElement,
  ScanInput,
  ScanOutput,
  TransactWriteItem,
  UpdateItemOutput,
} from './generated/types.js';
export type { DynamoDBClient } from './client.js';
export type { DynamoDBClientConfig } from './signed-request.js';
export type {
  DynamoDBCredentialProvider,
  DynamoDBCredentials,
  DynamoDBCredentialsInput,
} from './credential-provider.js';
