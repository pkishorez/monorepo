import type { McpServer } from '@agentclientprotocol/sdk/unstable';
import { Effect } from 'effect';
import type { Asked, Speaker, Used } from '../../shared/index.ts';
import type { Step } from './recordings/index.ts';

export interface Stage {
  readonly play: (step: Step) => Effect.Effect<unknown>;
  readonly recorded: (name: string) => Effect.Effect<void>;
}

export interface Given {
  readonly mcpServers?: ReadonlyArray<McpServer> | null;
  readonly _meta?: Readonly<Record<string, unknown>> | null;
}

interface Meta {
  readonly systemPrompt?: { readonly append?: string };
}

export const askedOf = (
  prompt: string,
  { mcpServers, _meta }: Given,
): Asked => ({
  prompt,
  instructions:
    (_meta?.['antigravity'] as Meta | undefined)?.systemPrompt?.append ?? null,
  mcp: Object.fromEntries(
    (mcpServers ?? []).flatMap((server) =>
      'url' in server
        ? [
            [
              server.name,
              {
                url: server.url,
                headers: Object.fromEntries(
                  server.headers.map(({ name, value }) => [name, value]),
                ),
              },
            ],
          ]
        : [],
    ),
  ),
});

export const makeSpeaker = ({ play, recorded }: Stage): Speaker => {
  const update = (of: Extract<Step, { readonly update: unknown }>['update']) =>
    Effect.asVoid(play({ update: of }));

  const call = <E>(
    about: {
      readonly name: string;
      readonly title: string;
      readonly kind: 'execute' | 'other';
      readonly rawInput: object;
    },
    work: (toolCallId: string) => Effect.Effect<Used, E>,
  ) =>
    Effect.gen(function* () {
      const toolCallId = `call_${crypto.randomUUID()}`;
      const mine = { ...about, toolCallId };
      yield* update({
        ...mine,
        sessionUpdate: 'tool_call',
        status: 'in_progress',
      });
      const used = yield* work(toolCallId);
      yield* update({
        ...mine,
        sessionUpdate: 'tool_call_update',
        status: used.isError === true ? 'failed' : 'completed',
        content: [
          { type: 'content', content: { type: 'text', text: used.text } },
        ],
      });
      return used;
    });

  return {
    says: (text) =>
      update({
        sessionUpdate: 'agent_message_chunk',
        content: { type: 'text', text },
      }),
    thinks: (text) =>
      update({
        sessionUpdate: 'agent_thought_chunk',
        content: { type: 'text', text },
      }),
    uses: (use, work) =>
      call(
        'command' in use
          ? {
              name: 'run_command',
              title: use.command,
              kind: 'execute',
              rawInput: { CommandLine: use.command },
            }
          : {
              name: `${use.server}/${use.tool}`,
              title: `${use.server}: ${use.tool}`,
              kind: 'other',
              rawInput: use.args,
            },
        () => work,
      ),
    asks: (question, options) =>
      call(
        {
          name: 'ask_question',
          title: 'Run ask_question',
          kind: 'other',
          rawInput: {
            questions: [{ is_multi_select: false, options, question }],
          },
        },
        (toolCallId) =>
          Effect.map(
            play({
              elicitation: {
                sessionId: '',
                toolCallId,
                mode: 'form',
                message: 'The agent has a question.',
                requestedSchema: {
                  type: 'object',
                  properties: {
                    q1: {
                      type: 'string',
                      title: question,
                      oneOf: options.map((title, index) => ({
                        const: String(index + 1),
                        title,
                      })),
                    },
                    q1_other: { type: 'string', title: 'Other' },
                  },
                },
              },
            }),
            (answer): Used => {
              const { content } = answer as {
                readonly content?: Readonly<Record<string, string>> | null;
              };
              const other = content?.['q1_other'];
              const text = other ?? options[Number(content?.['q1']) - 1] ?? '';
              return { text, isError: text === '' };
            },
          ),
      ).pipe(Effect.map(({ text }) => (text === '' ? null : text))),
    plays: recorded,
  };
};
