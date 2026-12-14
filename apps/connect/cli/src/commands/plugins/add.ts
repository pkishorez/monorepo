import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { Console, Effect } from 'effect';
import {
  isLocalName,
  NotLocalName,
  parseSource,
  sourceText,
} from '@kestack/connect-plugin-contract/shared';
import { Hub } from '../../services/hub/contract/index.js';
import { Store } from '../../services/store/contract/index.js';
import {
  type AccountFlags,
  hubFailed,
  type Wiring,
  withAccount,
} from '../shared.js';

const folderOf = (given: string) =>
  given.startsWith('~/') ? join(homedir(), given.slice(2)) : resolve(given);

const sourceOf = (given: string) =>
  parseSource(given).pipe(
    Effect.map((source) =>
      source._tag === 'Folder'
        ? { folder: true, text: folderOf(source.path) }
        : { folder: false, text: sourceText(source) },
    ),
    Effect.orElseSucceed(() => ({
      folder: true,
      text: folderOf(given.trim()),
    })),
    Effect.flatMap((source) =>
      !source.folder ||
      (existsSync(source.text) && statSync(source.text).isDirectory())
        ? Effect.succeed(source)
        : Effect.fail(
            new Error(
              `${given} is neither github.com/<owner>/<repo>#<plugin> nor a folder here`,
            ),
          ),
    ),
  );

const localOf = (folder: string) => {
  const name = basename(folder);
  return isLocalName(name)
    ? Effect.void
    : Effect.fail(new Error(new NotLocalName({ name }).message));
};

const computerOf = (name: string) =>
  Effect.flatMap(Store, (store) => store.connection).pipe(
    Effect.mapError((error) => new Error(error.message)),
    Effect.flatMap((kept) =>
      kept === null
        ? Effect.fail(
            new Error(
              `${name} has not run on this machine yet: run \`ke-connect --name ${name}\` once, then add the folder again`,
            ),
          )
        : Effect.succeed(kept.id),
    ),
  );

export const add = (wiring: Wiring) => (given: string, flags: AccountFlags) =>
  Effect.gen(function* () {
    const source = yield* sourceOf(given);
    if (source.folder) yield* localOf(source.text);
    const entry = yield* withAccount(
      wiring,
      flags,
    )((own) =>
      Effect.gen(function* () {
        const computer = source.folder ? yield* computerOf(own.name) : null;
        const hub = yield* Hub;
        return yield* hub.AddPlugin({ source: source.text, computer }).pipe(
          Effect.catchTags({
            SourceInvalid: (error) => Effect.fail(new Error(error.message)),
            NotLocalName: (error) => Effect.fail(new Error(error.message)),
            PluginTaken: ({ name }) =>
              Effect.fail(
                new Error(
                  source.folder
                    ? `${name} is an app of yours already; remove it first with \`ke-connect remove ${name}\``
                    : `${name} is on your list already; remove it first with \`ke-connect remove ${name}\``,
                ),
              ),
          }),
          Effect.mapError((error) =>
            error instanceof Error ? error : hubFailed(error),
          ),
        );
      }),
    );
    yield* Console.log(
      source.folder
        ? `Added ${entry.name} from ${source.text}: it runs on this Computer`
        : `Added ${entry.name} from ${sourceText(entry.source)}: every Computer of yours runs it`,
    );
  });
