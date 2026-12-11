import { Effect, FileSystem } from 'effect';
import { generateDynamoDBCode } from './generator.js';
import { loadManifest } from './manifest-loader.js';

export function generateDynamoDBTypes(outputPath?: string) {
  return Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;

    const output =
      outputPath || 'src/db/dynamodb/shared/client/generated/types.ts';

    const { manifest, rawJson } = yield* loadManifest();

    console.log('Generating DynamoDB Effect types...');
    const code = yield* generateDynamoDBCode(manifest);

    const outputDir = output.substring(0, output.lastIndexOf('/'));
    yield* fs.makeDirectory(outputDir, { recursive: true });

    yield* fs.writeFileString(output, code);

    const specPath = output.replace(/\.ts$/, '.spec.json');
    yield* fs.writeFileString(specPath, JSON.stringify(rawJson, null, 2));

    console.log(`Generated DynamoDB types: ${output}`);
    console.log(`Saved DynamoDB spec: ${specPath}`);

    return output;
  });
}

export { generateDynamoDBCode } from './generator.js';
export { loadManifest } from './manifest-loader.js';
export type { Manifest } from './schemas.js';
