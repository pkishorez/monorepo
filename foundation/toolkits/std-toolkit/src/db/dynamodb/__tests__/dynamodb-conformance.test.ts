import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  conformanceTable,
  runStorageConformance,
} from '../../std-table/__tests__/conformance/index.js';
import { DynamoDB } from '../index.js';

const endpoint = process.env.DYNAMODB_LOCAL_ENDPOINT;
const required = process.env.REQUIRE_DYNAMODB_LOCAL === 'true';

if (endpoint === undefined && required)
  throw new Error(
    'DYNAMODB_LOCAL_ENDPOINT is required when REQUIRE_DYNAMODB_LOCAL=true',
  );

if (endpoint !== undefined) {
  let tableNumber = 0;
  runStorageConformance({
    name: 'DynamoDB Local',
    makeLayer: () => {
      const config = {
        tableName: `portable-conformance-${process.pid}-${++tableNumber}`,
        region: 'local',
        endpoint,
        credentials: { accessKeyId: 'local', secretAccessKey: 'local' },
      };
      return Layer.unwrap(
        DynamoDB.createTable(conformanceTable, config).pipe(
          Effect.as(
            DynamoDB.bind(conformanceTable, { ...config, mode: 'disposable' })
              .layer,
          ),
        ),
      );
    },
  });
} else {
  describe.skip('storage conformance: DynamoDB Local', () => {
    it('requires DYNAMODB_LOCAL_ENDPOINT', () =>
      expect(endpoint).toBeUndefined());
  });
}
