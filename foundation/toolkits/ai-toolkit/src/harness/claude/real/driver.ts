import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  query,
  type Query,
  type SDKUserMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { Effect, Layer, Stream } from 'effect';
import { ChildProcessSpawner } from 'effect/process';
import { ClaudeError } from '../contract/index.js';
import {
  ClaudeDriver,
  type Driver,
  type Connection,
  type Sessions,
} from '../shared/index.js';
import { inHome, local } from './sessions.js';

const input = () => {
  const waiting: Array<SDKUserMessage> = [];
  let wake: (() => void) | undefined;
  let closed = false;
  const poke = () => {
    wake?.();
    wake = undefined;
  };
  const iterable = async function* () {
    while (!closed) {
      const next = waiting.shift();
      if (next !== undefined) yield next;
      else await new Promise<void>((resolve) => (wake = resolve));
    }
  };
  return {
    iterable: iterable(),
    write: (message: SDKUserMessage) => {
      waiting.push(message);
      poke();
    },
    close: () => {
      closed = true;
      poke();
    },
  };
};

const connect = (live: Query, write: Connection['write']): Connection => {
  const interrupt: (options: {
    readonly cancelQueued: boolean;
  }) => Promise<unknown> = live.interrupt.bind(live);
  return {
    messages: Stream.fromAsyncIterable(
      live,
      (cause) => new ClaudeError({ message: 'Claude Code exited', cause }),
    ),
    write,
    control: {
      initializationResult: live.initializationResult.bind(live),
      getContextUsage: live.getContextUsage.bind(live),
      mcpServerStatus: live.mcpServerStatus.bind(live),
      setModel: live.setModel.bind(live),
      setPermissionMode: live.setPermissionMode.bind(live),
      applyFlagSettings: live.applyFlagSettings.bind(live),
      stopTask: live.stopTask.bind(live),
      interrupt: () => interrupt({ cancelQueued: true }),
      usage: () =>
        live.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({
          skipBehaviors: true,
        }),
    },
  };
};

const driverOf = (sessions: Sessions): Driver => ({
  open: (options) =>
    options.pathToClaudeCodeExecutable === undefined
      ? Effect.fail(
          new ClaudeError({
            message:
              'Claude Code is not installed: install it from https://claude.com/claude-code, then sign in',
          }),
        )
      : Effect.acquireRelease(
          Effect.try({
            try: () => {
              const prompt = input();
              return {
                prompt,
                live: query({ prompt: prompt.iterable, options }),
              };
            },
            catch: (cause) =>
              new ClaudeError({ message: 'Claude Code did not start', cause }),
          }),
          ({ prompt, live }) =>
            Effect.sync(() => {
              prompt.close();
              live.close();
            }),
        ).pipe(Effect.map(({ prompt, live }) => connect(live, prompt.write))),
  scratch: Effect.acquireRelease(
    Effect.try({
      try: () =>
        realpathSync(mkdtempSync(join(tmpdir(), 'ai-toolkit-claude-scratch-'))),
      catch: (cause) =>
        new ClaudeError({
          message: 'Claude Code could not get a scratch folder',
          cause,
        }),
    }),
    (dir) => Effect.sync(() => rmSync(dir, { recursive: true, force: true })),
  ),
  sessions,
});

export const layer = (home: string | undefined) =>
  Layer.effect(
    ClaudeDriver,
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      return driverOf(home === undefined ? local : inHome(home, spawner));
    }),
  );
