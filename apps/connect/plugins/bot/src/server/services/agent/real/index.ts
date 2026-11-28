import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Duration, Effect, Exit, Layer, Stream } from 'effect';
import { Claude, type Out } from '@kestack/ai-toolkit/harness/claude';
import * as ClaudeReal from '@kestack/ai-toolkit/harness/claude/real';
import { PluginHost } from '@kestack/connect/plugin';
import type { Part } from '../../../rpc/bot/contract/index.js';
import { Agent, AgentFailed } from '../contract/index.js';
import { optionsOf, serversOf } from './options.js';
import { partsBuilder } from './parts.js';

export { optionsOf, serversOf } from './options.js';
export { partsBuilder } from './parts.js';

const make = Effect.gen(function* () {
  const claude = yield* Claude;
  const host = yield* PluginHost;
  const cwd = join(host.folders?.state ?? tmpdir(), 'chats');
  yield* Effect.sync(() => mkdirSync(cwd, { recursive: true, mode: 0o700 }));
  const ids = new Map<string, string>();

  return Agent.of({
    run: (input) =>
      Stream.suspend(() => {
        const servers = serversOf(input.mcps);
        const options = optionsOf(input, servers);
        const built = partsBuilder(servers);
        const known = ids.get(input.session);
        let recorded = false;
        const outs =
          known === undefined
            ? claude.create({ cwd, prompt: input.prompt, options })
            : claude.send({ id: known, cwd, prompt: input.prompt, options });
        const handle = (
          out: Out,
        ): Effect.Effect<ReadonlyArray<Part> | null, AgentFailed> => {
          switch (out._tag) {
            case 'Started':
              return Effect.sync(() => {
                ids.set(input.session, out.id);
                return null;
              });
            case 'Record':
              recorded = true;
              return Effect.succeed(
                built.take(out.record) ? built.parts() : null,
              );
            case 'Requested': {
              const id = ids.get(input.session);
              const mcp = out.request.toolName.startsWith('mcp__');
              return id === undefined
                ? Effect.succeed(null)
                : claude
                    .respond(
                      id,
                      out.request.options.requestId,
                      mcp
                        ? { behavior: 'allow', updatedInput: out.request.input }
                        : {
                            behavior: 'deny',
                            message: 'The bot may use only MCP tools',
                          },
                    )
                    .pipe(Effect.ignore, Effect.as(null));
            }
            case 'Ended':
              return out.status === 'failed'
                ? Effect.fail(
                    new AgentFailed({
                      problem: out.error ?? 'Claude Code stopped',
                    }),
                  )
                : Effect.succeed(null);
            default:
              return Effect.succeed(null);
          }
        };
        return outs.pipe(
          Stream.mapError(
            (error) => new AgentFailed({ problem: error.message }),
          ),
          Stream.mapEffect(handle),
          Stream.onExit((exit) =>
            Effect.sync(() => {
              if (Exit.isFailure(exit) && known === undefined && !recorded)
                ids.delete(input.session);
            }),
          ),
          Stream.filter(
            (parts): parts is ReadonlyArray<Part> => parts !== null,
          ),
        );
      }),
    cancel: (session) => {
      const id = ids.get(session);
      return id === undefined ? Effect.void : Effect.ignore(claude.cancel(id));
    },
  });
});

export const agentOver = Layer.effect(Agent, make);

export const agentLive = agentOver.pipe(
  Layer.provide(ClaudeReal.layer({ linger: Duration.zero })),
);
