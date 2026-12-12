import { Effect, Layer } from 'effect';
import { Apps } from '@kestack/connect-plugin/server';
import {
  type Called,
  type Place,
  type Tool,
  Upstream,
  UpstreamAway,
} from '../contract/index.ts';

const WITHIN = '60 seconds';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const lastData = (text: string) => {
  const lines = text
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice('data:'.length).trim());
  return lines.at(-1) ?? '';
};

const replyOf = (contentType: string, text: string): unknown => {
  try {
    return JSON.parse(
      contentType.includes('text/event-stream') ? lastData(text) : text,
    );
  } catch {
    return null;
  }
};

const away = (why: string) => new UpstreamAway({ why });

const placesOf = (called: Called): ReadonlyArray<Place> => {
  const structured = called.structuredContent;
  const listed =
    isObject(structured) && Array.isArray(structured['computers'])
      ? structured['computers']
      : [];
  return listed.filter(isObject).map((place) => ({
    id: String(place['id'] ?? ''),
    name: String(place['name'] ?? place['id'] ?? ''),
    online: place['online'] === true,
    apps: (Array.isArray(place['apps']) ? place['apps'] : [])
      .filter(isObject)
      .map((app) => ({
        name: String(app['name'] ?? ''),
        title: String(app['title'] ?? app['name'] ?? ''),
      })),
  }));
};

export const layer = Layer.effect(
  Upstream,
  Effect.gen(function* () {
    const apps = yield* Apps;
    let next = 1;
    const ask = (method: string, params: Readonly<Record<string, unknown>>) =>
      Effect.gen(function* () {
        const at = yield* Effect.mapError(apps.mcp, ({ why }) => away(why));
        const id = next++;
        const response = yield* Effect.tryPromise({
          try: (signal) =>
            fetch(at.url, {
              method: 'POST',
              signal,
              headers: {
                ...at.headers,
                'content-type': 'application/json',
                accept: 'application/json, text/event-stream',
              },
              body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
            }),
          catch: (cause) =>
            away(
              `Connect could not be reached: ${cause instanceof Error ? cause.message : String(cause)}`,
            ),
        });
        const text = yield* Effect.tryPromise({
          try: () => response.text(),
          catch: () => away('Connect stopped answering'),
        });
        const reply = replyOf(response.headers.get('content-type') ?? '', text);
        if (!response.ok || !isObject(reply))
          return yield* away(
            `Connect answered ${response.status}${isObject(reply) && isObject(reply['error']) ? `: ${String(reply['error']['message'])}` : ''}`,
          );
        if (isObject(reply['error']))
          return yield* away(String(reply['error']['message'] ?? 'refused'));
        return isObject(reply['result']) ? reply['result'] : {};
      }).pipe(
        Effect.timeoutOrElse({
          duration: WITHIN,
          orElse: () => Effect.fail(away('Connect took too long to answer')),
        }),
      );
    const call = (name: string, args: Readonly<Record<string, unknown>>) =>
      Effect.map(
        ask('tools/call', { name, arguments: args }),
        (result) => result as unknown as Called,
      );
    return Upstream.of({
      tools: Effect.map(ask('tools/list', {}), (result) =>
        Array.isArray(result['tools'])
          ? (result['tools'].filter(isObject) as unknown as ReadonlyArray<Tool>)
          : [],
      ),
      computers: Effect.map(call(Upstream.COMPUTERS, {}), placesOf),
      call,
    });
  }),
);
