import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { Effect, Layer, Schema } from 'effect';
import { Folder } from '@kestack/cli-platform';

import { KeptApps } from '../contract/index.js';

const RECENT = join(homedir(), '.kestack', 'devtools', 'recent-fake-apps.json');

const StoredAppSchema = Schema.Struct({
  id: Schema.String,
  folder: Schema.String,
  name: Schema.String,
});

const Recent = Schema.fromJsonString(
  Schema.Array(Schema.Struct({ folder: Schema.String, name: Schema.String })),
);

export const keptAppsLayer = (recent = RECENT) =>
  Layer.effect(KeptApps)(
    Effect.map(Folder, (folder) => {
      const file = folder.json('fake-apps.json', {
        schema: Schema.Struct({
          apps: Schema.optionalKey(Schema.Array(StoredAppSchema)),
        }),
        default: {},
      });
      return {
        kept: file.get.pipe(
          Effect.map(({ apps }) => apps ?? null),
          Effect.orElseSucceed(() => []),
        ),
        recent: Effect.tryPromise(() => readFile(recent, 'utf8')).pipe(
          Effect.flatMap(Schema.decodeUnknownEffect(Recent)),
          Effect.orElseSucceed(() => []),
        ),
        keep: (apps) => file.set({ apps }).pipe(Effect.ignore),
      };
    }),
  );
