import type { Context, Layer } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpRouter } from 'effect/http';

const OLDER = [
  McpProtocol.v2025_11_25,
  McpProtocol.v2025_06_18,
  McpProtocol.v2025_03_26,
] as const;

const WITHOUT_A_VERSION = '2025-03-26';

const VERSION = 'mcp-protocol-version';

const SESSION = 'mcp-session-id';

type Handler = (
  request: Request,
  context: Context.Context<never>,
) => Promise<Response>;

interface Served {
  readonly name: string;
  readonly version: string;
  readonly instructions?: string | undefined;
  readonly path: HttpRouter.PathInput;
}

const isOlder = ({ method, headers }: Request) => {
  const version = headers.get(VERSION);
  return (
    method === 'POST' &&
    (version === null ||
      OLDER.some(({ protocolVersion }) => protocolVersion === version))
  );
};

const isInitialize = (body: string) => {
  try {
    return JSON.parse(body)?.method === 'initialize';
  } catch {
    return false;
  }
};

const initialize = (request: Request, protocolVersion: string) => {
  const headers = new Headers(request.headers);
  headers.delete(VERSION);
  return new Request(request.url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 0,
      method: 'initialize',
      params: {
        protocolVersion,
        capabilities: {},
        clientInfo: { name: 'older-client', version: '1' },
      },
    }),
  });
};

const withBody = (
  { url, headers, signal }: Request,
  body: string,
  also: Record<string, string> = {},
) => {
  const sent = new Headers(headers);
  for (const [name, value] of Object.entries(also)) sent.set(name, value);
  return new Request(url, { method: 'POST', headers: sent, body, signal });
};

const answerOlder = async (
  handler: Handler,
  request: Request,
  context: Context.Context<never>,
) => {
  const body = await request.text();
  if (isInitialize(body)) return handler(withBody(request, body), context);
  const version = request.headers.get(VERSION) ?? WITHOUT_A_VERSION;
  const opened = await handler(initialize(request, version), context);
  await opened.arrayBuffer();
  return handler(
    withBody(request, body, {
      [VERSION]: version,
      [SESSION]: opened.headers.get(SESSION) ?? '',
    }),
    context,
  );
};

export const answerMcp = (
  served: Served,
  registrations: () => Layer.Layer<never, unknown>,
): Handler => {
  const newest = HttpRouter.toWebHandler(
    McpServer.layerHttpRequestScoped({
      ...served,
      protocols: [McpProtocol.v2026_07_28],
      registrations: registrations(),
    }) as unknown as Layer.Layer<never, unknown, HttpRouter.HttpRouter>,
    { disableLogger: true },
  );

  return async (request, context) => {
    if (!isOlder(request)) return newest.handler(request, context);
    const { handler, dispose } = HttpRouter.toWebHandler(
      McpServer.layerHttp({
        ...served,
        protocols: OLDER,
        registrations: registrations(),
      }) as unknown as Layer.Layer<never, unknown, HttpRouter.HttpRouter>,
      { disableLogger: true },
    );
    try {
      const { status, headers, ...answered } = await answerOlder(
        handler,
        request,
        context,
      ).then(async (response) => ({
        status: response.status,
        headers: new Headers(response.headers),
        body: await response.arrayBuffer(),
      }));
      headers.delete(SESSION);
      return new Response(
        answered.body.byteLength === 0 ? null : answered.body,
        { status, headers },
      );
    } finally {
      await dispose();
    }
  };
};
