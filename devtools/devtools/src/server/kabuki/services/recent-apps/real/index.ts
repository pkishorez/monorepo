import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

import { Effect, Layer, Schema } from 'effect';

import { RecentFakeAppSchema } from '../../../../rpc/contract/index.js';
import { RecentApps } from '../contract/index.js';

const FILE = join(homedir(), '.kestack', 'devtools', 'recent-fake-apps.json');

const Kept = Schema.fromJsonString(Schema.Array(RecentFakeAppSchema));

export const recentAppsLayer = (file = FILE) =>
  Layer.succeed(RecentApps)({
    kept: Effect.tryPromise(() => readFile(file, 'utf8')).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Kept)),
      Effect.orElseSucceed(() => []),
    ),
    keep: (recent) =>
      Effect.tryPromise(async () => {
        await mkdir(dirname(file), { recursive: true });
        const next = `${file}.${crypto.randomUUID()}`;
        await writeFile(next, JSON.stringify(recent));
        await rename(next, file);
      }).pipe(Effect.ignore),
  });
