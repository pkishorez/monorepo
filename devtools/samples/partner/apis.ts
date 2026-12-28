import {
  Client,
  StreamableHTTPClientTransport,
  withOAuth,
} from '@modelcontextprotocol/client';
import { connection } from './connection.ts';
import type { Api } from './connection.ts';

export type { Api };

const askTodos = async (visitor: string, method: string, body?: object) => {
  const { provider, serverUrl } = connection(visitor, 'todos');
  const response = await withOAuth(provider, serverUrl)(fetch)(
    `${serverUrl}/todos`,
    {
      method,
      ...(body !== undefined && {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    },
  );
  if (!response.ok)
    throw new Error(
      `Todos refused (${response.status}): ${await response.text()}`,
    );
  return response;
};

const withNotes = async <A>(
  visitor: string,
  work: (notes: Client) => Promise<A>,
) => {
  const { provider, serverUrl } = connection(visitor, 'notes');
  const notes = new Client(
    { name: 'Partner', version: '1.0.0' },
    { versionNegotiation: { mode: 'auto' } },
  );
  await notes.connect(
    new StreamableHTTPClientTransport(new URL(serverUrl), {
      authProvider: provider,
    }),
  );
  try {
    return await work(notes);
  } finally {
    await notes.close();
  }
};

const callTool = async (
  notes: Client,
  name: string,
  given: Record<string, unknown> = {},
) => {
  const answered = await notes.callTool({ name, arguments: given });
  if (answered.isError === true)
    throw new Error(`Notes refused: ${JSON.stringify(answered.content)}`);
  return answered.structuredContent;
};

const todos = {
  name: 'Todos',
  read: async (visitor: string) => {
    const list = (await (
      await askTodos(visitor, 'GET')
    ).json()) as ReadonlyArray<{
      readonly title: string;
    }>;
    return {
      items: list.map(({ title }) => title),
      tools: null,
    };
  },
  add: async (visitor: string, title: string) => {
    await askTodos(visitor, 'POST', { title });
  },
};

export const removeAllTodos = async (visitor: string) => {
  await askTodos(visitor, 'DELETE');
};

const notes = {
  name: 'Notes',
  read: (visitor: string) =>
    withNotes(visitor, async (client) => {
      const { tools } = await client.listTools();
      const names = tools.map(({ name }) => name);
      if (!names.includes('read_notes')) return { items: [], tools: names };
      const { notes } = (await callTool(client, 'read_notes')) as {
        readonly notes: ReadonlyArray<{ readonly text: string }>;
      };
      return { items: notes.map(({ text }) => text), tools: names };
    }),
  add: (visitor: string, text: string) =>
    withNotes(visitor, async (client) => {
      await callTool(client, 'write_note', { text });
    }),
};

export const apis = { todos, notes };

export const isApi = (name: string): name is Api => Object.hasOwn(apis, name);
