import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';

export type Servers = Record<
  string,
  { readonly url: string; readonly headers: Record<string, string> }
>;

const AS_LONG_AS_A_USER_TAKES_MS = 10 * 60_000;

export const useTool = async (
  servers: Servers,
  name: string,
  input: Record<string, unknown>,
) => {
  const server = servers['connect'];
  if (server === undefined) return 'I have no tools.';
  const client = new Client({ name: 'pretend-claude', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(server.url), {
      requestInit: { headers: server.headers },
    }),
  );
  try {
    const { tools } = await client.listTools();
    if (!tools.some((tool) => tool.name === name)) return `I have no ${name}.`;
    const { content } = await client.callTool(
      { name, arguments: input },
      { timeout: AS_LONG_AS_A_USER_TAKES_MS },
    );
    return content
      .flatMap((part) => (part.type === 'text' ? [part.text] : []))
      .join('\n');
  } finally {
    await client.close();
  }
};
