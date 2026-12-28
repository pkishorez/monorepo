import {
  Client,
  StreamableHTTPClientTransport,
  withOAuth,
} from '@modelcontextprotocol/client';
import { connection } from './connection.ts';
import type { Api } from './connection.ts';

export type { Api };

const askTodos = async (method: string, body?: object) => {
  const { provider, serverUrl } = connection('todos');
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

const withNotes = async <A>(work: (notes: Client) => Promise<A>) => {
  const { provider, serverUrl } = connection('notes');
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
  read: async () => {
    const list = (await (await askTodos('GET')).json()) as ReadonlyArray<{
      readonly title: string;
    }>;
    return {
      items: list.map(({ title }) => title),
      tools: null,
    };
  },
  add: async (title: string) => {
    await askTodos('POST', { title });
  },
};

export const removeAllTodos = async () => {
  await askTodos('DELETE');
};

const notes = {
  name: 'Notes',
  read: () =>
    withNotes(async (client) => {
      const { tools } = await client.listTools();
      const names = tools.map(({ name }) => name);
      if (!names.includes('read_notes')) return { items: [], tools: names };
      const { notes } = (await callTool(client, 'read_notes')) as {
        readonly notes: ReadonlyArray<{ readonly text: string }>;
      };
      return { items: notes.map(({ text }) => text), tools: names };
    }),
  add: (text: string) =>
    withNotes(async (client) => {
      await callTool(client, 'write_note', { text });
    }),
};

export const apis = { todos, notes };

export const isApi = (name: string): name is Api => Object.hasOwn(apis, name);
