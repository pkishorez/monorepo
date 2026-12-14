import { Effect, Layer } from 'effect';
import {
  MCP_PATH,
  TOKEN_HEADER,
} from '@kestack/connect-plugin-contract/server';
import type { Called } from '../../door/contract/index.js';
import { Target, type TargetAt, TargetAway } from '../contract/index.js';
import { ofPlugin, PREFIX_SPLIT, targetToolOf, toolsOf } from './tools.js';

export { ofPlugin, riskOf, targetToolOf } from './tools.js';

const WITHIN = '60 seconds';

const LOCAL = '127.0.0.1';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const away = (why: string) => new TargetAway({ why });

const lastData = (text: string) =>
  text
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice('data:'.length).trim())
    .at(-1) ?? '';

const replyOf = (contentType: string, text: string): unknown => {
  try {
    return JSON.parse(
      contentType.includes('text/event-stream') ? lastData(text) : text,
    );
  } catch {
    return null;
  }
};

const SESSIONLESS = '2026-07-28';

const ASKER = { name: 'ke-connect', version: '1' };

const sessionless = (
  method: string,
  params: Readonly<Record<string, unknown>>,
) => ({
  headers: {
    'mcp-protocol-version': SESSIONLESS,
    'mcp-method': method,
    ...(method === 'tools/call' && typeof params['name'] === 'string'
      ? { 'mcp-name': params['name'] }
      : {}),
  },
  params: {
    ...params,
    _meta: {
      ...(isObject(params['_meta']) ? params['_meta'] : {}),
      'io.modelcontextprotocol/protocolVersion': SESSIONLESS,
      'io.modelcontextprotocol/clientCapabilities': {},
      'io.modelcontextprotocol/clientInfo': ASKER,
    },
  },
});

interface Place {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly cloud: boolean;
}

export const layer = (options: TargetOptions) =>
  Layer.sync(Target, () => {
    const fetch = options.fetch ?? globalThis.fetch;
    let next = 1;
    const placeOf = (at: TargetAt): Effect.Effect<Place, TargetAway> => {
      if (at.local !== null)
        return Effect.succeed({
          url: `http://${LOCAL}:${at.local.port}${MCP_PATH}`,
          headers: { [TOKEN_HEADER]: at.local.token },
          cloud: false,
        });
      if (at.credential === null)
        return Effect.fail(
          away(
            `${at.plugin} on ${at.target} cannot be reached: this Chat has no credential. Send a message from the app to carry on.`,
          ),
        );
      return Effect.succeed({
        url: `${options.cloud.replace(/\/+$/, '')}${MCP_PATH}`,
        headers: { authorization: `Bearer ${at.credential}` },
        cloud: true,
      });
    };
    const ask = (
      place: Place,
      method: string,
      params: Readonly<Record<string, unknown>>,
    ) =>
      Effect.gen(function* () {
        const id = next++;
        const direct = place.cloud
          ? { headers: {}, params }
          : sessionless(method, params);
        const response = yield* Effect.tryPromise({
          try: (signal) =>
            fetch(place.url, {
              method: 'POST',
              signal,
              headers: {
                ...place.headers,
                ...direct.headers,
                'content-type': 'application/json',
                accept: 'application/json, text/event-stream',
              },
              body: JSON.stringify({
                jsonrpc: '2.0',
                id,
                method,
                params: direct.params,
              }),
            }),
          catch: (cause) =>
            away(
              `The app could not be reached: ${cause instanceof Error ? cause.message : String(cause)}`,
            ),
        });
        const text = yield* Effect.tryPromise({
          try: () => response.text(),
          catch: () => away('The app stopped answering'),
        });
        const reply = replyOf(response.headers.get('content-type') ?? '', text);
        if (!response.ok || !isObject(reply))
          return yield* away(
            `The app answered ${response.status}${isObject(reply) && isObject(reply['error']) ? `: ${String(reply['error']['message'])}` : ''}`,
          );
        if (isObject(reply['error']))
          return yield* away(String(reply['error']['message'] ?? 'refused'));
        return isObject(reply['result']) ? reply['result'] : {};
      }).pipe(
        Effect.timeoutOrElse({
          duration: WITHIN,
          orElse: () => Effect.fail(away('The app took too long to answer')),
        }),
      );
    return Target.of({
      tools: (at) =>
        Effect.gen(function* () {
          const place = yield* placeOf(at);
          const listed = toolsOf(yield* ask(place, 'tools/list', {}));
          return place.cloud
            ? ofPlugin(listed, at.plugin)
            : listed.map((tool) => targetToolOf(tool));
        }),
      call: (at, tool, args) =>
        Effect.gen(function* () {
          const place = yield* placeOf(at);
          const result = yield* ask(
            place,
            'tools/call',
            place.cloud
              ? {
                  name: `${at.plugin}${PREFIX_SPLIT}${tool}`,
                  arguments: { ...args, [Target.COMPUTER]: at.target },
                }
              : { name: tool, arguments: args },
          );
          return result as unknown as Called;
        }),
    });
  });

export interface TargetOptions {
  readonly cloud: string;
  readonly fetch?: typeof globalThis.fetch;
}
