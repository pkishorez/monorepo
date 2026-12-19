import { randomUUID } from 'node:crypto';
import { copyFile, link, readdir, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { Duration, Effect, Layer, Schedule } from 'effect';
import { Downloads } from '../../downloads/contract/index.ts';
import { Folder } from '../../folder/contract/index.ts';
import { Background } from '../contract/index.ts';
import { nodeFor } from '../shared/index.ts';
import { exists, failed, onDisk } from './file.ts';
import { installed, isSame } from './installed.ts';
import type { Keeper } from './service.ts';

const HOME = 'background';
const POLL = Schedule.spaced(Duration.millis(100));
const TO_START = Duration.seconds(30);

const putInPlace = (
  doing: string,
  path: string,
  make: (next: string) => Promise<void>,
) =>
  onDisk(doing, async () => {
    const next = `${path}.${randomUUID()}`;
    try {
      await make(next);
      await rename(next, path);
    } finally {
      await rm(next, { force: true });
    }
  });

const keepOnly = (path: string, kind: string) =>
  onDisk(`delete what ran before ${path}`, async () => {
    const others = (await readdir(dirname(path))).filter(
      (name) => name.startsWith(kind) && name !== basename(path),
    );
    for (const name of others) await rm(join(dirname(path), name));
  });

export const backgroundLayer = ({
  label,
  computer,
  keeper,
  env,
}: {
  readonly label: string;
  readonly computer: string;
  readonly keeper: Keeper;
  readonly env: { readonly [name: string]: string };
}) =>
  Layer.effect(Background)(
    Effect.gen(function* () {
      const folder = yield* Folder;
      const downloads = yield* Downloads;
      const known = folder.json(`${HOME}/info.json`, installed);

      const pathOf = (name: string) =>
        Effect.mapError(folder.path(name), failed(`use ${name}`));

      const node = Effect.gen(function* () {
        const wanted = nodeFor(computer);
        return wanted === null
          ? yield* Effect.fail(
              failed('get Node')(
                `there is none for this computer, ${computer}`,
              ),
            )
          : wanted;
      });

      const keepNode = (wanted: NonNullable<ReturnType<typeof nodeFor>>) =>
        Effect.gen(function* () {
          const path = yield* pathOf(
            `${HOME}/node-${wanted.sha256.slice(0, 12)}`,
          );
          if (yield* exists(path)) return path;
          const unpacked = yield* Effect.mapError(
            downloads.getUnpacked(wanted),
            failed('get Node'),
          );
          yield* putInPlace('keep Node', path, (next) =>
            link(join(unpacked, wanted.inside), next),
          );
          return path;
        });

      const started = keeper.status(label).pipe(
        Effect.repeat({
          until: (status) => status === 'running',
          schedule: POLL,
        }),
        Effect.timeoutOrElse({
          duration: TO_START,
          orElse: () =>
            Effect.fail(
              failed(`start ${label}`)('it stops as soon as it starts'),
            ),
        }),
      );

      return {
        turnOn: ({ file, args = [] }) =>
          Effect.gen(function* () {
            const engine = yield* node;
            const wanted = {
              file: basename(file),
              sha256: yield* Effect.mapError(
                downloads.sha256(file),
                failed('read the program'),
              ),
              node: engine.sha256,
              args,
            };
            const before = yield* Effect.mapError(
              known.get,
              failed('read what is running'),
            );
            const status = yield* keeper.status(label);
            if (status === 'running' && isSame(before, wanted))
              return 'already-running';

            const nodePath = yield* keepNode(engine);
            const program = yield* pathOf(`${HOME}/program/${wanted.file}`);
            yield* putInPlace('keep the program', program, (next) =>
              copyFile(file, next),
            );
            yield* keeper.turnOn({
              label,
              command: [nodePath, program, ...args],
              env,
              folder: yield* pathOf('.'),
              log: yield* pathOf('logs/background.log'),
            });
            yield* started;
            yield* Effect.mapError(
              known.set(wanted),
              failed('write what is running'),
            );
            yield* keepOnly(nodePath, 'node-');
            yield* keepOnly(program, '');
            return status === 'off' || isSame(before, wanted)
              ? 'started'
              : 'updated';
          }),
        turnOff: keeper.turnOff(label),
        status: keeper.status(label),
      };
    }),
  );
