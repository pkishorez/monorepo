import type {
  Options,
  PermissionResult,
  SDKMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { Effect } from 'effect';
import type { Asked, Speaker, Use } from '../../shared/index.ts';
import type { RecordingEntry, RequestEntry } from './recordings/index.js';

export interface Stage {
  readonly model: string;
  readonly play: (
    entries: ReadonlyArray<RecordingEntry>,
  ) => Effect.Effect<void>;
  readonly ask: (
    request: RequestEntry['request'],
  ) => Effect.Effect<PermissionResult | null | undefined>;
  readonly recorded: (name: string) => ReadonlyArray<RecordingEntry>;
}

const native = (message: object): RecordingEntry => ({
  message: message as SDKMessage,
});

const idOf = (kind: string) => `${kind}_${crypto.randomUUID()}`;

const calledFor = (use: Use) =>
  'command' in use
    ? { name: 'Bash', input: { command: use.command } }
    : { name: `mcp__${use.server}__${use.tool}`, input: use.args };

const CHANNELS = {
  text: { start: { type: 'text', text: '' }, delta: 'text_delta' },
  thinking: {
    start: { type: 'thinking', thinking: '', signature: '' },
    delta: 'thinking_delta',
  },
} as const;

type Channel = keyof typeof CHANNELS;

export const askedOf = (prompt: string, options: Options): Asked => {
  const { systemPrompt, mcpServers = {} } = options;
  return {
    prompt,
    instructions:
      typeof systemPrompt === 'object' && 'append' in systemPrompt
        ? (systemPrompt.append ?? null)
        : null,
    mcp: Object.fromEntries(
      Object.entries(mcpServers).flatMap(([name, server]) =>
        'url' in server
          ? [[name, { url: server.url, headers: server.headers ?? {} }]]
          : [],
      ),
    ),
  };
};

export const makeSpeaker = ({ model, play, ask, recorded }: Stage) => {
  let open:
    | { readonly id: string; readonly channel: Channel; words: string }
    | undefined;

  const assistant = (id: string, content: object) =>
    native({
      type: 'assistant',
      message: {
        id,
        type: 'message',
        role: 'assistant',
        model,
        content: [content],
      },
      parent_tool_use_id: null,
    });

  const user = (content: object) =>
    native({
      type: 'user',
      message: { role: 'user', content: [content] },
      parent_tool_use_id: null,
    });

  const streamed = (event: object) =>
    native({ type: 'stream_event', event, parent_tool_use_id: null });

  const finish = Effect.suspend(() => {
    if (open === undefined) return Effect.void;
    const { id, channel, words } = open;
    open = undefined;
    return play([
      assistant(id, { ...CHANNELS[channel].start, [channel]: words }),
      streamed({ type: 'content_block_stop', index: 0 }),
      streamed({ type: 'message_stop' }),
    ]);
  });

  const writes = (channel: Channel) => (words: string) =>
    Effect.gen(function* () {
      if (open?.channel !== channel) {
        yield* finish;
        open = { id: idOf('msg'), channel, words: '' };
        yield* play([
          streamed({
            type: 'message_start',
            message: { id: open.id, role: 'assistant', model, content: [] },
          }),
          streamed({
            type: 'content_block_start',
            index: 0,
            content_block: CHANNELS[channel].start,
          }),
        ]);
      }
      open.words += words;
      yield* play([
        streamed({
          type: 'content_block_delta',
          index: 0,
          delta: { type: CHANNELS[channel].delta, [channel]: words },
        }),
      ]);
    });

  const calls = (id: string, name: string, input: object) =>
    Effect.andThen(
      finish,
      play([assistant(idOf('msg'), { type: 'tool_use', id, name, input })]),
    );

  const answered = (id: string, content: string, is_error: boolean) =>
    play([user({ type: 'tool_result', tool_use_id: id, content, is_error })]);

  const speaker: Speaker = {
    says: writes('text'),
    thinks: writes('thinking'),
    uses: (use, work) =>
      Effect.gen(function* () {
        const id = idOf('toolu');
        const { name, input } = calledFor(use);
        yield* calls(id, name, input);
        const used = yield* work;
        yield* answered(id, used.text, used.isError === true);
        return used;
      }),
    asks: (questions) =>
      Effect.gen(function* () {
        const id = idOf('toolu');
        const toolName = 'AskUserQuestion';
        const input = {
          questions: questions.map(({ question, options, isMany = false }) => ({
            question,
            header: 'Question',
            multiSelect: isMany,
            options: options.map(({ label, description = '' }) => ({
              label,
              description,
            })),
          })),
        };
        yield* calls(id, toolName, input);
        const reply = yield* ask({
          toolName,
          input,
          options: {
            displayName: toolName,
            toolUseID: id,
            requestId: crypto.randomUUID(),
          },
        });
        const answers =
          reply?.behavior === 'allow'
            ? ((reply.updatedInput?.['answers'] ?? null) as Readonly<
                Record<string, string>
              > | null)
            : null;
        yield* answered(
          id,
          answers === null
            ? 'The user declined.'
            : `The user answered: ${JSON.stringify(answers)}.`,
          answers === null,
        );
        return answers;
      }),
    plays: (name) => Effect.andThen(finish, play(recorded(name))),
  };
  return { speaker, finish };
};
