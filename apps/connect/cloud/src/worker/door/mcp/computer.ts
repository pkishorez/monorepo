import { Effect, Schema } from 'effect';
import { MCP_PATH, type Statuses } from '@kestack/connect-protocol/heartbeat';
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
  readonly statuses: Statuses;
  readonly versions: Readonly<Record<string, string>>;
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
  readonly newest: (
    computers: ReadonlyArray<McpComputer>,
    plugin: string,
  ) => McpComputer | null;
  readonly online: (computer: McpComputer) => boolean;
  readonly title: (plugin: string) => string;
}

export interface Talk {
  readonly forwarding: Forwarding;
  readonly computer: McpComputer;
  readonly plugin: string;
  readonly version: string;
}

const SESSION = 'mcp-session-id';
const VERSION = 'mcp-protocol-version';

const OPENING = 'connect-cloud';

const post = (talk: Talk, message: Message, session: string | null) => {
  const headers = new Headers({
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  });
  if (session !== null) {
    headers.set(SESSION, session);
    headers.set(VERSION, talk.version);
  }
  return talk.forwarding
    .send(talk.computer, talk.plugin, {
      method: 'POST',
      rest: MCP_PATH,
      headers,
      body: JSON.stringify(message),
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
};

const nameOf = (talk: Talk) => talk.computer.displayName ?? talk.computer.name;

const close = (talk: Talk, session: string | null) =>
  session === null
    ? Effect.void
    : talk.forwarding
        .send(talk.computer, talk.plugin, {
          method: 'DELETE',
          rest: MCP_PATH,
          headers: new Headers({ [SESSION]: session, [VERSION]: talk.version }),
          body: null,
        })
        .pipe(
          Effect.flatMap((response) =>
            Effect.promise(() => response.body?.cancel() ?? Promise.resolve()),
          ),
          Effect.ignore,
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

const opened = (talk: Talk) =>
  Effect.flatMap(
    post(
      talk,
      {
        jsonrpc: '2.0',
        id: OPENING,
        method: 'initialize',
        params: {
          protocolVersion: talk.version,
          capabilities: {},
          clientInfo: { name: OPENING, version: '1' },
        },
      },
      null,
    ),
    (response) => {
      const session = response.headers.get(SESSION);
      return Effect.flatMap(
        Effect.promise(() => response.body?.cancel() ?? Promise.resolve()),
        () =>
          session === null
            ? Effect.fail(
                new Unanswered({
                  why: `${nameOf(talk)} started no MCP session for ${talk.plugin}.`,
                }),
              )
            : Effect.succeed(session),
      );
    },
  );

export const askFor = (
  talk: Talk,
  message: Message,
): Effect.Effect<Reply, Unanswered> =>
  message.method === 'initialize'
    ? Effect.flatMap(post(talk, message, null), (response) =>
        Effect.ensuring(
          replyTo(message, talk)(response),
          close(talk, response.headers.get(SESSION)),
        ),
      )
    : Effect.acquireUseRelease(
        opened(talk),
        (session) =>
          Effect.flatMap(post(talk, message, session), replyTo(message, talk)),
        (session) => close(talk, session),
      );

const closing = (response: Response, done: () => Promise<void>) => {
  const headers = new Headers(response.headers);
  headers.delete(SESSION);
  const body =
    response.body === null
      ? null
      : response.body.pipeThrough(new TransformStream({ flush: done }));
  if (body === null) void done();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

export const passFor = (
  talk: Talk,
  message: Message,
): Effect.Effect<Response, Unanswered> =>
  Effect.flatMap(opened(talk), (session) =>
    post(talk, message, session).pipe(
      Effect.tapError(() => close(talk, session)),
      Effect.map((response) =>
        closing(response, () => Effect.runPromise(close(talk, session))),
      ),
    ),
  );
