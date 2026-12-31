import { Clock, Effect } from 'effect';
import type {
  Answer,
  Params,
  RequestId,
  ThreadItem,
  ThreadStartParams,
} from '../contract/index.ts';
import type { Asked, Speaker } from '../../shared/index.ts';
import type { Message } from '../shared/index.ts';

export interface Stage {
  readonly threadId: string;
  readonly turnId: string;
  readonly cwd: string;
  readonly offer: (message: Message) => Effect.Effect<unknown>;
  readonly ask: (
    request: Extract<Message, { readonly id: RequestId }>,
  ) => Effect.Effect<Answer>;
  readonly play: (recording: string) => Effect.Effect<void>;
}

type Writing = 'agentMessage' | 'reasoning';

const WAYS: Readonly<
  Record<Writing, (id: string, words: string) => ThreadItem>
> = {
  agentMessage: (id, text) => ({
    type: 'agentMessage',
    id,
    text,
    phase: 'final_answer',
    memoryCitation: null,
    delivery: null,
    questions: null,
    moderation: null,
  }),
  reasoning: (id, words) => ({
    type: 'reasoning',
    id,
    summary: words === '' ? [] : [words],
    content: [],
  }),
};

type Config = NonNullable<ThreadStartParams['config']>;

const serversOf = (config: Config): Asked['mcp'] =>
  Object.fromEntries(
    Object.entries(config).flatMap(([key, value]) => {
      const name = /^mcp_servers\.([^.]+)$/.exec(key)?.[1];
      const server = value as {
        readonly url?: string;
        readonly http_headers?: Readonly<Record<string, string>>;
      } | null;
      return name === undefined || server?.url === undefined
        ? []
        : [[name, { url: server.url, headers: server.http_headers ?? {} }]];
    }),
  );

export const askedOf = (
  { input }: Params<'turn/start'>,
  given: Pick<ThreadStartParams, 'config' | 'developerInstructions'>,
): Asked => ({
  prompt: input
    .flatMap((one) => (one.type === 'text' ? [one.text] : []))
    .join(''),
  instructions: given.developerInstructions ?? null,
  mcp: serversOf(given.config ?? {}),
});

export const makeSpeaker = ({
  threadId,
  turnId,
  cwd,
  offer,
  ask,
  play,
}: Stage) => {
  const where = { threadId, turnId };
  let open:
    | { readonly id: string; readonly way: Writing; words: string }
    | undefined;

  const started = (item: ThreadItem) =>
    Effect.flatMap(Clock.currentTimeMillis, (startedAtMs) =>
      offer({
        method: 'item/started',
        params: { item, ...where, startedAtMs },
      }),
    );

  const completed = (item: ThreadItem) =>
    Effect.flatMap(Clock.currentTimeMillis, (completedAtMs) =>
      offer({
        method: 'item/completed',
        params: { item, ...where, completedAtMs },
      }),
    );

  const finish = Effect.suspend(() => {
    if (open === undefined) return Effect.void;
    const { id, way, words } = open;
    open = undefined;
    return Effect.asVoid(completed(WAYS[way](id, words)));
  });

  const writes = (way: Writing) => (words: string) =>
    Effect.gen(function* () {
      if (open?.way !== way) {
        yield* finish;
        open = { id: crypto.randomUUID(), way, words: '' };
        yield* started(WAYS[way](open.id, ''));
      }
      open.words += words;
      const delta = { ...where, itemId: open.id, delta: words };
      yield* offer(
        way === 'agentMessage'
          ? { method: 'item/agentMessage/delta', params: delta }
          : {
              method: 'item/reasoning/summaryTextDelta',
              params: { ...delta, summaryIndex: 0 },
            },
      );
    });

  const speaker: Speaker = {
    says: writes('agentMessage'),
    thinks: writes('reasoning'),
    uses: (use, work) =>
      Effect.gen(function* () {
        const id = crypto.randomUUID();
        const from = yield* Clock.currentTimeMillis;
        const item: ThreadItem =
          'command' in use
            ? {
                type: 'commandExecution',
                id,
                pluginId: null,
                scriptPath: null,
                command: use.command,
                cwd,
                processId: null,
                source: 'agent',
                status: 'inProgress',
                commandActions: [{ type: 'unknown', command: use.command }],
                aggregatedOutput: null,
                exitCode: null,
                durationMs: null,
              }
            : {
                type: 'mcpToolCall',
                id,
                server: use.server,
                environmentId: null,
                tool: use.tool,
                status: 'inProgress',
                arguments: JSON.parse(JSON.stringify(use.args)),
                appContext: null,
                mcpAppUi: null,
                pluginId: null,
                readOnlyHint: null,
                result: null,
                error: null,
                durationMs: null,
              };
        yield* finish;
        yield* started(item);
        const used = yield* work;
        const isError = used.isError === true;
        const ended = {
          status: isError ? ('failed' as const) : ('completed' as const),
          durationMs: (yield* Clock.currentTimeMillis) - from,
        };
        yield* completed(
          item.type === 'commandExecution'
            ? {
                ...item,
                ...ended,
                aggregatedOutput: used.text,
                exitCode: isError ? 1 : 0,
              }
            : {
                ...item,
                ...ended,
                result: isError
                  ? null
                  : {
                      content: [{ type: 'text', text: used.text }],
                      structuredContent: null,
                      _meta: null,
                    },
                error: isError ? { message: used.text } : null,
              },
        );
        return used;
      }),
    asks: (question, options) =>
      Effect.gen(function* () {
        yield* finish;
        const id = crypto.randomUUID();
        const answer = yield* ask({
          method: 'item/tool/requestUserInput',
          id,
          params: {
            ...where,
            itemId: id,
            questions: [
              {
                id: 'q1',
                header: 'Question',
                question,
                isOther: true,
                isSecret: false,
                options: options.map((label) => ({ label, description: '' })),
              },
            ],
            isBlocking: true,
            autoResolutionMs: null,
          },
        });
        yield* offer({
          method: 'serverRequest/resolved',
          params: { threadId, requestId: id },
        });
        return 'answers' in answer
          ? (answer.answers?.['q1']?.answers.join(', ') ?? null)
          : null;
      }),
    plays: (name) => Effect.andThen(finish, play(name)),
  };
  return { speaker, finish };
};
