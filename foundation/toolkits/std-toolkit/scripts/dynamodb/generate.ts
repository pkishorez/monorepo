#!/usr/bin/env bun

import process from 'node:process';
import { NodeFileSystem, NodeHttpClient } from '@effect/platform-node';
import { Effect } from 'effect';
import { generateDynamoDBTypes } from './generate/index.js';

if (import.meta.main) {
  const args = process.argv.slice(2);
  const outputPath = args[0];

  const program = generateDynamoDBTypes(outputPath).pipe(
    Effect.provide(NodeFileSystem.layer),
    Effect.provide(NodeHttpClient.layer),
  );

  Effect.runPromise(program).catch(console.error);
}

export {
  generateDynamoDBCode,
  generateDynamoDBTypes,
} from './generate/index.js';
