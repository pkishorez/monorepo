import { Effect, Schema } from 'effect';
import {
  type ComputerKind,
  type ReportedPlugin,
  type Statuses,
} from '@kestack/connect-plugin-contract/shared';
import { MCP_PATH } from '@kestack/connect-plugin-contract/server';
import { type Message, type Reply, replyOf } from './tools.js';

export class Unanswered extends Schema.TaggedError<Unanswered>()('Unanswered', {
  why: Schema.String,
}) {}

export interface McpComputer {
  readonly id: string;
  readonly name: string;
  readonly displayName: string | null;
  readonly url: string | null;
  readonly key: string;
  readonly lastSeen: number;
  readonly kind: ComputerKind | null;
  readonly reported: Readonly<Record<string, ReportedPlugin>>;
  readonly statuses: Statuses;
  readonly versions: Readonly<Record<string, string>>;
  readonly contracts: Readonly<Record<string, number>> | null;
}

export interface Sent {
  readonly method: string;
  readonly rest: string;
  readonly headers: Headers;
  readonly body: BodyInit | null;
}

export interface Forwarding {
  readonly send: (
    computer: McpComputer,
    plugin: string,
    sent: Sent,
  ) => Effect.Effect<Response, unknown>;
  readonly newestFirst: (
    computers: ReadonlyArray<McpComputer>,
    plugin: string,
  ) => ReadonlyArray<McpComputer>;
  readonly online: (computer: McpComputer) => boolean;
  readonly title: (
    computers: ReadonlyArray<McpComputer>,
    plugin: string,
  ) => string;
}

export interface Talk {
  readonly forwarding: Forwarding;
  readonly computer: McpComputer;
  readonly plugin: string;
}

const SESSIONLESS = '2026-07-28';

const ASKER = { name: 'connect-cloud', version: '1' };

const metaOf = (message: Message) => {
  const meta = message.params?.['_meta'];
  return typeof meta === 'object' && meta !== null ? meta : {};
};

const selfContained = (message: Message): Message => ({
  ...message,
  params: {
    ...message.params,
    _meta: {
      ...metaOf(message),
      'io.modelcontextprotocol/protocolVersion': SESSIONLESS,
      'io.modelcontextprotocol/clientCapabilities': {},
      'io.modelcontextprotocol/clientInfo': ASKER,
    },
  },
});

const SENTINEL = ['=?base64?', '?='] as const;

const headerValue = (value: string) =>
  /^[\x20-\x7e]*$/.test(value) &&
  value.trim() === value &&
  !(value.startsWith(SENTINEL[0]) && value.endsWith(SENTINEL[1]))
    ? value
    : `${SENTINEL[0]}${btoa(String.fromCharCode(...new TextEncoder().encode(value)))}${SENTINEL[1]}`;

const routed = (message: Message) => {
  const headers = new Headers({
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': SESSIONLESS,
    'mcp-method': message.method,
  });
  const name = message.params?.['name'];
  if (message.method === 'tools/call' && typeof name === 'string')
    headers.set('mcp-name', headerValue(name));
  return headers;
};

const nameOf = (talk: Talk) => talk.computer.displayName ?? talk.computer.name;

const post = (talk: Talk, message: Message) =>
  talk.forwarding
    .send(talk.computer, talk.plugin, {
      method: 'POST',
      rest: MCP_PATH,
      headers: routed(message),
      body: JSON.stringify(selfContained(message)),
    })
    .pipe(
      Effect.mapError(
        () => new Unanswered({ why: `${nameOf(talk)} did not answer.` }),
      ),
      Effect.flatMap((response) =>
        response.ok
          ? Effect.succeed(response)
          : Effect.flatMap(
              Effect.promise(
                () => response.body?.cancel() ?? Promise.resolve(),
              ),
              () =>
                Effect.fail(
                  new Unanswered({
                    why: `${nameOf(talk)} answered ${response.status} for ${talk.plugin}'s MCP.`,
                  }),
                ),
            ),
      ),
    );

const framesOf = (text: string, type: string | null) =>
  type?.includes('text/event-stream')
    ? text
        .split(/\r?\n\r?\n/)
        .map((event) =>
          event
            .split(/\r?\n/)
            .filter((line) => line.startsWith('data:'))
            .map((line) => line.slice(5).replace(/^ /, ''))
            .join('\n'),
        )
        .filter((data) => data !== '')
    : [text];

const replyTo = (message: Message, talk: Talk) => (response: Response) =>
  Effect.flatMap(
    Effect.promise(() => response.text()),
    (text) => {
      const found = framesOf(text, response.headers.get('content-type'))
        .map(replyOf)
        .find(
          (reply): reply is Reply =>
            reply !== null && reply.id === (message.id ?? null),
        );
      return found === undefined
        ? Effect.fail(
            new Unanswered({
              why: `${nameOf(talk)} gave no answer to ${message.method}.`,
            }),
          )
        : Effect.succeed(found);
    },
  );

export const askFor = (
  talk: Talk,
  message: Message,
): Effect.Effect<Reply, Unanswered> =>
  Effect.flatMap(post(talk, message), replyTo(message, talk));

export const passFor = (
  talk: Talk,
  message: Message,
): Effect.Effect<Response, Unanswered> => post(talk, message);
