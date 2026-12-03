import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Duration, Effect, Layer, Schema, Stream } from 'effect';
import { Claude, type Out } from '@kestack/ai-toolkit/harness/claude';
import * as ClaudeReal from '@kestack/ai-toolkit/harness/claude/real';
import { Plugin } from '@kestack/connect-plugin';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import type { Part } from '../../plugin.ts';
import { Agent, AgentFailed } from './index.ts';
import { mayUse, optionsOf, serversOf } from './options.ts';
import { partsBuilder } from './parts.ts';

const definition = StdTable.define('claude').primary('pk', 'sk').build();

const resumes = definition
  .entity(
    EntityESchema.make('Resume', 'chat', { session: Schema.String }).build(),
  )
  .primary()
  .build();

export const claudeTable = StdTable.make(definition, { resumes });

const chatsFolder = () => join(process.env['PLUGIN_DATA'] ?? tmpdir(), 'chats');

const make = Effect.gen(function* () {
  const claude = yield* Claude;
  const table = yield* Plugin.table(claudeTable);
  const cwd = chatsFolder();
  yield* Effect.sync(() => mkdirSync(cwd, { recursive: true, mode: 0o700 }));
  const running = new Map<string, string>();
  const resumeOf = (chat: string) =>
    claudeTable.resumes.get({ chat }).pipe(
      Effect.provideContext(table),
      Effect.map((found) =>
        found === null || found.meta._d === true ? null : found.value.session,
      ),
      Effect.orDie,
    );
  const remember = (chat: string, session: string) =>
    Effect.gen(function* () {
      const found = yield* claudeTable.resumes.get({ chat });
      if (found === null) yield* claudeTable.resumes.insert({ chat, session });
      else yield* claudeTable.resumes.getAndUpdate({ chat }, { session });
    }).pipe(Effect.provideContext(table), Effect.orDie);

  return Agent.of({
    run: (input) =>
      Stream.unwrap(
        Effect.map(resumeOf(input.chat), (known) => {
          const servers = serversOf(input.mcps);
          const options = optionsOf(input, servers);
          const built = partsBuilder(servers);
          const allowed = mayUse(input.web);
          let current: string | null = known;
          let recorded = false;
          const outs =
            known === null
              ? claude.create({ cwd, prompt: input.prompt, options })
              : claude.send({ id: known, cwd, prompt: input.prompt, options });
          const handle = (
            out: Out,
          ): Effect.Effect<ReadonlyArray<Part> | null, AgentFailed> => {
            switch (out._tag) {
              case 'Started':
                return Effect.sync(() => {
                  current = out.id;
                  running.set(input.chat, out.id);
                  return null;
                });
              case 'Record': {
                const fresh = recorded || current === known ? null : current;
                recorded = true;
                const parts = built.take(out.record) ? built.parts() : null;
                return fresh === null
                  ? Effect.succeed(parts)
                  : Effect.as(remember(input.chat, fresh), parts);
              }
              case 'Requested': {
                const may = allowed(out.request.toolName);
                return current === null
                  ? Effect.succeed(null)
                  : claude
                      .respond(
                        current,
                        out.request.options.requestId,
                        may
                          ? {
                              behavior: 'allow',
                              updatedInput: out.request.input,
                            }
                          : {
                              behavior: 'deny',
                              message:
                                'The bot may use only MCP tools and the web tools its chat allows',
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
            Stream.ensuring(Effect.sync(() => running.delete(input.chat))),
            Stream.filter(
              (parts): parts is ReadonlyArray<Part> => parts !== null,
            ),
          );
        }),
      ),
    cancel: (chat) => {
      const id = running.get(chat);
      return id === undefined ? Effect.void : Effect.ignore(claude.cancel(id));
    },
  });
});

export const agentOver = Layer.effect(Agent, make);

export const claudeAgent = agentOver.pipe(
  Layer.provide(ClaudeReal.layer({ linger: Duration.zero })),
);
