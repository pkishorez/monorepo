import { Deferred, Effect, Queue, Stream } from 'effect';
import type {
  AgentService,
  Entry,
  Event,
  Harness,
  McpServer,
  RunInput,
} from '@kestack/ai-toolkit/agent';
import { NoSession } from '@kestack/ai-toolkit/agent';

export const CALL = /^call ([A-Za-z0-9_-]+)(?: (\{.*\}))?$/;

export const DOOR_PREFIX = 'mcp__connect__';

type Reply = Parameters<AgentService['respond']>[2];

const allowed = (reply: Reply) =>
  reply !== null &&
  Object.values(reply).some((item) => item.choices.includes('allow'));

const urlOf = (input: RunInput) => {
  const servers = Object.values(input.setup?.mcp ?? {});
  const first = servers.find(
    (server): server is Extract<McpServer, { readonly url: string }> =>
      'url' in server,
  );
  return first ?? null;
};

const textOfResult = (result: unknown) => {
  const content =
    typeof result === 'object' && result !== null && 'content' in result
      ? (result as { readonly content: unknown }).content
      : null;
  return Array.isArray(content)
    ? content
        .map((part) =>
          typeof part === 'object' && part !== null && 'text' in part
            ? String((part as { readonly text: unknown }).text)
            : '',
        )
        .join('\n')
    : '';
};

const callDoor = (
  door: Extract<McpServer, { readonly url: string }>,
  name: string,
  args: unknown,
) =>
  Effect.promise(async () => {
    const response = await fetch(door.url, {
      method: 'POST',
      headers: { ...door.headers, 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    });
    const body = (await response.json()) as { readonly result?: unknown };
    return textOfResult(body.result);
  });

export const makeScriptedAgent = (harness: Harness): AgentService => {
  let sessions = 0;
  let requests = 0;
  const open = new Map<string, Deferred.Deferred<Reply>>();
  const stops = new Map<string, Deferred.Deferred<void>>();
  const turn = (session: string, input: RunInput) =>
    Stream.callback<Entry>((queue) =>
      Effect.gen(function* () {
        const stop = yield* Deferred.make<void>();
        stops.set(session, stop);
        let at = 0;
        const emit = (event: Event) =>
          Queue.offer(queue, { v: 1, harness, session, at: at++, event });
        let said = '';
        const say = (text: string) =>
          Effect.andThen(
            emit({
              _tag: 'Text',
              block: `b${at}`,
              channel: 'text',
              agent: null,
              offset: 0,
              text,
            }),
            Effect.sync(() => {
              said = text;
            }),
          );
        const work = Effect.gen(function* () {
          yield* emit({ _tag: 'Started', session });
          yield* emit({ _tag: 'Prompted', prompt: input.prompt, images: [] });
          const calls = input.prompt
            .split('\n')
            .map((line) => CALL.exec(line.trim()))
            .filter((found) => found !== null);
          if (calls.length === 0)
            yield* say(`You said: ${input.prompt.split('\n').at(-1) ?? ''}`);
          for (const found of calls) {
            const name = found[1]!;
            const args = JSON.parse(found[2] ?? '{}') as unknown;
            const id = `r${++requests}`;
            const answer = yield* Deferred.make<Reply>();
            open.set(`${session}/${id}`, answer);
            yield* emit({
              _tag: 'Requested',
              request: {
                id,
                kind: 'approval',
                title: `Use ${name}`,
                call: `c${id}`,
                items: [],
                native: { toolName: `${DOOR_PREFIX}${name}`, input: args },
              },
            });
            const reply = yield* Deferred.await(answer);
            yield* emit({ _tag: 'Answered', request: id, reply });
            const door = urlOf(input);
            if (!allowed(reply) || door === null) {
              yield* say(`${name} was not allowed`);
              continue;
            }
            yield* say(yield* callDoor(door, name, args));
          }
          return 'completed' as const;
        });
        const status = yield* Effect.raceFirst(
          work,
          Effect.as(Deferred.await(stop), 'cancelled' as const),
        );
        yield* emit({ _tag: 'Ended', status, text: said, native: null });
        yield* Queue.end(queue);
      }).pipe(Effect.ensuring(Effect.sync(() => stops.delete(session)))),
    );
  return {
    harness,
    capabilities: {
      steer: false,
      fork: false,
      always: false,
      elicitation: false,
      plan: false,
      levels: ['ask'],
      clean: { settings: true, skills: true, mcp: true },
    },
    run: (input) => turn(`${harness}-session-${++sessions}`, input),
    send: (input) => turn(input.session, input),
    fork: (input) => turn(`${harness}-session-${++sessions}`, input),
    respond: (session, request, reply) =>
      Effect.suspend(() => {
        const answer = open.get(`${session}/${request}`);
        if (answer === undefined) return Effect.void;
        open.delete(`${session}/${request}`);
        return Effect.asVoid(Deferred.succeed(answer, reply));
      }),
    cancel: (session) =>
      Effect.suspend(() => {
        const stop = stops.get(session);
        return stop === undefined
          ? Effect.fail(new NoSession({ session }))
          : Effect.asVoid(Deferred.succeed(stop, undefined));
      }),
    watch: () => Stream.empty,
    status: Effect.succeed({
      installed: true,
      version: '1.0.0',
      signedIn: true,
      account: 'ada@fake',
      models: [
        { id: `${harness}-small`, name: 'Small', efforts: [], default: true },
        {
          id: `${harness}-large`,
          name: 'Large',
          efforts: ['low', 'high'],
          default: false,
        },
      ],
    }),
    ask: () => Effect.die('The scripted agent does not ask'),
  } as AgentService;
};
