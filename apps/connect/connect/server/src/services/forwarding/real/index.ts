import {
  Agent,
  IncomingMessage,
  ServerResponse,
  request as askApp,
} from 'node:http';
import type { IncomingHttpHeaders } from 'node:http';
import { connect } from 'node:net';
import { NodeHttpServerRequest } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { HttpServerResponse } from 'effect/http';
import { Forwarding } from '../contract/index.ts';
import type { ForwardedTo } from '../contract/index.ts';

const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

const NOT_ANSWERED =
  'HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\nContent-Length: 0\r\n\r\n';

const agent = new Agent({ keepAlive: true });

const http1Only = Effect.succeed(
  HttpServerResponse.text('Only HTTP/1.1 is forwarded', { status: 505 }),
);

const forwardedHeaders = (incoming: IncomingMessage, prefix: string) => {
  const before = incoming.headers['x-forwarded-for'];
  const from = incoming.socket.remoteAddress ?? '';
  return {
    'x-forwarded-for':
      before === undefined ? from : `${String(before)}, ${from}`,
    'x-forwarded-host': String(
      incoming.headers['x-forwarded-host'] ?? incoming.headers.host ?? '',
    ),
    'x-forwarded-proto': String(
      incoming.headers['x-forwarded-proto'] ?? 'http',
    ),
    'x-forwarded-prefix': prefix,
  };
};

const withoutHopByHop = (headers: IncomingHttpHeaders) => {
  const named = String(headers.connection ?? '')
    .toLowerCase()
    .split(',')
    .map((one) => one.trim());
  return Object.fromEntries(
    Object.entries(headers).filter(
      ([name]) =>
        !HOP_BY_HOP.has(name) && !named.includes(name) && !name.startsWith(':'),
    ),
  );
};

const forwardRequest = (
  incoming: IncomingMessage,
  response: ServerResponse,
  { host, port, path, prefix }: ForwardedTo,
) => {
  const toApp = askApp(
    {
      host,
      port,
      path,
      agent,
      method: incoming.method,
      headers: {
        ...withoutHopByHop(incoming.headers),
        ...forwardedHeaders(incoming, prefix),
      },
    },
    (fromApp) => {
      response.writeHead(
        fromApp.statusCode ?? 502,
        withoutHopByHop(fromApp.headers),
      );
      fromApp.pipe(response);
      fromApp.on('error', () => response.destroy());
    },
  );
  toApp.on('error', () => {
    if (response.headersSent) response.destroy();
    else
      response
        .writeHead(502, { 'content-type': 'text/plain' })
        .end('The App did not answer');
  });
  response.on('close', () => {
    if (!response.writableFinished) toApp.destroy();
  });
  incoming.pipe(toApp);
};

const requestHead = (
  incoming: IncomingMessage,
  { path, prefix }: ForwardedTo,
) => {
  const lines = [`${incoming.method} ${path} HTTP/1.1`];
  for (let at = 0; at < incoming.rawHeaders.length; at += 2) {
    const name = incoming.rawHeaders[at] ?? '';
    if (!name.toLowerCase().startsWith('x-forwarded-'))
      lines.push(`${name}: ${incoming.rawHeaders[at + 1] ?? ''}`);
  }
  for (const [name, value] of Object.entries(
    forwardedHeaders(incoming, prefix),
  ))
    lines.push(`${name}: ${value}`);
  return `${lines.join('\r\n')}\r\n\r\n`;
};

const forwardUpgrade = (incoming: IncomingMessage, to: ForwardedTo) => {
  const person = incoming.socket;
  const app = connect(to.port, to.host);
  let connected = false;
  person.on('error', () => app.destroy());
  person.on('close', () => app.destroy());
  app.on('close', () => person.destroy());
  app.on('error', () => {
    if (connected) person.destroy();
    else person.end(NOT_ANSWERED);
  });
  app.once('connect', () => {
    connected = true;
    person.setNoDelay(true);
    app.setNoDelay(true);
    app.write(requestHead(incoming, to), 'latin1');
    person.pipe(app).pipe(person);
  });
};

export const nodeForwardingLayer = Layer.succeed(Forwarding)({
  forward: (request, to) =>
    Effect.callback<HttpServerResponse.HttpServerResponse>((resume) => {
      const incoming = NodeHttpServerRequest.toIncomingMessage(request);
      if (!(incoming instanceof IncomingMessage)) return resume(http1Only);
      const done = () => resume(Effect.succeed(HttpServerResponse.empty()));
      if (incoming.headers.upgrade !== undefined) {
        incoming.socket.once('close', done);
        forwardUpgrade(incoming, to);
      } else {
        const response = NodeHttpServerRequest.toServerResponse(request);
        if (!(response instanceof ServerResponse)) return resume(http1Only);
        response.once('close', done);
        forwardRequest(incoming, response, to);
      }
      return Effect.sync(() => incoming.socket.destroy());
    }),
});
