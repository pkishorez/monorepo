import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import {
  deleteSession,
  getSessionInfo,
  getSessionMessages,
  getSubagentMessages,
  listSessions,
  listSubagents,
  renameSession,
  tagSession,
} from '@anthropic-ai/claude-agent-sdk';
import { Effect } from 'effect';
import { ChildProcess, type ChildProcessSpawner } from 'effect/process';
import { ClaudeError } from '../contract/index.js';
import type { Sessions } from '../shared/index.js';

const script = [
  'const [url, name, args] = process.argv.slice(1);',
  'const sdk = await import(url);',
  'try {',
  '  const value = await sdk[name](...JSON.parse(args));',
  '  process.stdout.write(JSON.stringify({ value: value ?? null }));',
  '} catch (error) {',
  '  process.stdout.write(JSON.stringify({ error: String(error?.message ?? error) }));',
  '}',
].join('\n');

const sdkUrl = (): string =>
  pathToFileURL(
    createRequire(import.meta.url).resolve('@anthropic-ai/claude-agent-sdk'),
  ).href;

const trimmed = (args: ReadonlyArray<unknown>): ReadonlyArray<unknown> =>
  args.at(-1) === undefined && args.length > 0
    ? trimmed(args.slice(0, -1))
    : args;

const decoded = (output: string) =>
  Effect.try({
    try: (): { readonly value?: unknown; readonly error?: string } =>
      JSON.parse(output),
    catch: (cause) =>
      new ClaudeError({
        message:
          'Claude Code sessions answered in a shape the toolkit does not know',
        cause,
      }),
  }).pipe(
    Effect.flatMap((answer) =>
      answer.error === undefined
        ? Effect.succeed(answer.value ?? undefined)
        : Effect.fail(new ClaudeError({ message: answer.error })),
    ),
  );

export const local: Sessions = {
  listSessions,
  getSessionInfo,
  getSessionMessages,
  listSubagents,
  getSubagentMessages,
  renameSession,
  tagSession,
  deleteSession,
};

export const inHome = (
  home: string,
  spawner: ChildProcessSpawner.ChildProcessSpawner['Service'],
): Sessions => {
  const call = <A>(
    name: keyof Sessions,
    args: ReadonlyArray<unknown>,
    store: unknown,
    here: () => Promise<A>,
  ): Promise<A> =>
    store !== undefined
      ? here()
      : Effect.runPromise(
          spawner
            .string(
              ChildProcess.make(
                process.execPath,
                [
                  '--input-type=module',
                  '-e',
                  script,
                  sdkUrl(),
                  name,
                  JSON.stringify(trimmed(args)),
                ],
                { env: { CLAUDE_CONFIG_DIR: home }, extendEnv: true },
              ),
            )
            .pipe(
              Effect.mapError(
                (cause) =>
                  new ClaudeError({
                    message: 'Claude Code sessions could not be read',
                    cause,
                  }),
              ),
              Effect.flatMap(decoded),
              Effect.map((value): A => value as A),
            ),
        );
  return {
    listSessions: (options) =>
      call('listSessions', [options], options?.sessionStore, () =>
        listSessions(options),
      ),
    getSessionInfo: (session, options) =>
      call('getSessionInfo', [session, options], options?.sessionStore, () =>
        getSessionInfo(session, options),
      ),
    getSessionMessages: (session, options) =>
      call(
        'getSessionMessages',
        [session, options],
        options?.sessionStore,
        () => getSessionMessages(session, options),
      ),
    listSubagents: (session, options) =>
      call('listSubagents', [session, options], options?.sessionStore, () =>
        listSubagents(session, options),
      ),
    getSubagentMessages: (session, agentId, options) =>
      call(
        'getSubagentMessages',
        [session, agentId, options],
        options?.sessionStore,
        () => getSubagentMessages(session, agentId, options),
      ),
    renameSession: (session, title, options) =>
      call(
        'renameSession',
        [session, title, options],
        options?.sessionStore,
        () => renameSession(session, title, options),
      ),
    tagSession: (session, tag, options) =>
      call('tagSession', [session, tag, options], options?.sessionStore, () =>
        tagSession(session, tag, options),
      ),
    deleteSession: (session, options) =>
      call('deleteSession', [session, options], options?.sessionStore, () =>
        deleteSession(session, options),
      ),
  };
};
