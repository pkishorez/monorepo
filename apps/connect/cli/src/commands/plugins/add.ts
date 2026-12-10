import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { Console, Effect } from 'effect';
import { parseSource, sourceText } from '@kestack/connect-protocol/package';
import { Hub } from '../../services/hub/contract/index.js';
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
      source._tag === 'GitHub' ? sourceText(source) : folderOf(source.path),
    ),
    Effect.orElseSucceed(() => folderOf(given.trim())),
    Effect.flatMap((text) =>
      text.startsWith('github.com/') ||
      (existsSync(text) && statSync(text).isDirectory())
        ? Effect.succeed(text)
        : Effect.fail(
            new Error(
              `${given} is neither github.com/<owner>/<repo>#<plugin> nor a folder here`,
            ),
          ),
    ),
  );

export const add = (wiring: Wiring) => (given: string, flags: AccountFlags) =>
  Effect.gen(function* () {
    const source = yield* sourceOf(given);
    const entry = yield* withAccount(
      wiring,
      flags,
    )(() =>
      Effect.flatMap(Hub, (hub) => hub.AddPlugin({ source })).pipe(
        Effect.catchTags({
          SourceInvalid: (error) => Effect.fail(new Error(error.message)),
          PluginTaken: ({ name }) =>
            Effect.fail(
              new Error(
                `${name} is on your list already; remove it first with \`ke-connect remove ${name}\``,
              ),
            ),
          OfficialPlugin: ({ name }) =>
            Effect.fail(
              new Error(`${name} is an Official Plugin's name: pick another`),
            ),
        }),
        Effect.mapError((error) =>
          error instanceof Error ? error : hubFailed(error),
        ),
      ),
    );
    yield* Console.log(
      `Added ${entry.name} from ${sourceText(entry.source)}: every Computer of yours runs it`,
    );
  });
