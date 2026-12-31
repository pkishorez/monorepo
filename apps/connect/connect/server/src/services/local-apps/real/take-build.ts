import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { Clock, Effect, Option, Schema } from 'effect';
import {
  AppManifest,
  CONNECT,
  MANIFEST_FILE,
  SERVER_FILE,
  UI_FILE,
} from '@kestack/connect-contracts/connect';
import { BuildFailed } from '../contract/index.ts';
import type { Built } from '../contract/index.ts';

const FILES = [MANIFEST_FILE, SERVER_FILE, UI_FILE];

const decodeManifest = Schema.decodeUnknownOption(
  Schema.fromJsonString(AppManifest),
);

const sha256 = (bytes: Buffer) =>
  createHash('sha256').update(bytes).digest('hex');

const failed = (message: string) => Effect.fail(new BuildFailed({ message }));

const trying = <A>(work: () => A) =>
  Effect.try({
    try: work,
    catch: (cause) =>
      new BuildFailed({
        message: cause instanceof Error ? cause.message : String(cause),
      }),
  });

export const takeBuild = ({
  folder,
  output,
  into,
}: {
  readonly folder: string;
  readonly output: string;
  readonly into: string;
}): Effect.Effect<Built, BuildFailed> =>
  Effect.gen(function* () {
    const from = resolve(folder, output);
    const missing = FILES.filter((file) => !existsSync(join(from, file)));
    if (missing.length > 0)
      return yield* failed(
        `The build made no ${missing.join(', ')} in ${output}. Name the folder it writes to as connect.local.output in package.json`,
      );
    const read = (file: string) => trying(() => readFileSync(join(from, file)));
    const manifest = Option.getOrNull(
      decodeManifest((yield* read(MANIFEST_FILE)).toString('utf8')),
    );
    if (manifest === null)
      return yield* failed(
        `${output}/${MANIFEST_FILE} is not what the Connect SDK writes`,
      );
    if (manifest.connect > CONNECT)
      return yield* failed(
        `This App is built for Connect ${manifest.connect}, and this is Connect ${CONNECT}. Update Connect first`,
      );
    const now = yield* Clock.currentTimeMillis;
    const server = Buffer.concat([
      yield* read(SERVER_FILE),
      Buffer.from(
        `\n// Built from ${JSON.stringify(folder)} at ${new Date(now).toISOString()}\n`,
      ),
    ]);
    const ui = yield* read(UI_FILE);
    const serverSha256 = sha256(server);
    yield* trying(() => {
      const kept = join(into, serverSha256);
      const making = `${kept}.part`;
      rmSync(making, { recursive: true, force: true });
      mkdirSync(making, { recursive: true, mode: 0o700 });
      writeFileSync(join(making, SERVER_FILE), server);
      writeFileSync(join(making, UI_FILE), ui);
      renameSync(making, kept);
    });
    return {
      serverSha256,
      uiSha256: sha256(ui),
      size: server.byteLength + ui.byteLength,
    };
  });
