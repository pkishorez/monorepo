import { Schema } from 'effect';
import { Action, Plugin } from '@kestack/connect-plugin-contract';
import { RISK_META } from '@kestack/connect-plugin-contract/shared';
import {
  FORWARD_HEADER,
  verifyForward,
} from '@kestack/connect-cloud-contract/forward';

const Item = Schema.Struct({ text: Schema.String, at: Schema.String });

const kept = <const Name extends string, const Noun extends string>(
  name: Name,
  noun: Noun,
) =>
  Plugin.define({
    name,
    title: name,
    about: `${noun}s kept on each Computer.`,
    minCli: '0.0.0',
    actions: [
      Action.mutation(`add_${noun}` as `add_${Noun}`, {
        about: `Adds a ${noun}.`,
        input: { text: Schema.String },
        output: Item,
        risk: 'safe',
      }),
      Action.query(`list_${noun}s` as `list_${Noun}s`, {
        about: `Lists the ${noun}s.`,
        output: Schema.Struct({ items: Schema.Array(Item) }),
      }),
      Action.query('count', { for: 'rpc', output: Schema.Number }),
    ],
  });

const PLUGINS = { todos: kept('todos', 'todo'), notes: kept('notes', 'note') };

type Kept = keyof typeof PLUGINS;

interface Rpc {
  readonly id?: number | string;
  readonly method: string;
  readonly params?: {
    readonly name?: string;
    readonly arguments?: Record<string, unknown>;
  };
}

const toolsOf = (plugin: Kept) =>
  PLUGINS[plugin].actions
    .filter((action) => action.for !== 'rpc')
    .map((action) => {
      const fields = Object.keys(
        'input' in action && action.input !== undefined ? action.input : {},
      );
      return {
        name: action.name,
        description: action.about ?? action.name,
        inputSchema: {
          type: 'object',
          properties: Object.fromEntries(
            fields.map((field) => [field, { type: 'string' }]),
          ),
          ...(fields.length === 0 ? {} : { required: fields }),
        },
        _meta: { [RISK_META]: action.risk },
      };
    });

const mcpOf = (plugin: Kept, computer: string) => {
  const items: Array<typeof Item.Type> = [];
  const result = (message: Rpc): unknown => {
    if (message.method === 'tools/list') return { tools: toolsOf(plugin) };
    const name = message.params?.name ?? '';
    const text = String(message.params?.arguments?.['text'] ?? '');
    const answer = name.startsWith('add_')
      ? (() => {
          const item = { text, at: computer };
          items.push(item);
          return item;
        })()
      : { items: [...items] };
    return {
      content: [{ type: 'text', text: JSON.stringify(answer) }],
      structuredContent: answer,
      isError: false,
    };
  };
  return (message: Rpc) =>
    Response.json({ jsonrpc: '2.0', id: message.id, result: result(message) });
};

export interface Heard {
  readonly computer: string;
  readonly plugin: string;
  readonly method: string;
  readonly body: unknown;
}

const PATH = /^\/plugins\/([a-z0-9-]+)(\/.*)$/;

export const fakeComputer = async (
  id: string,
  plugins: ReadonlyArray<Kept>,
  heard: Array<Heard>,
  now: () => number,
) => {
  const served = new Map(plugins.map((plugin) => [plugin, mcpOf(plugin, id)]));
  const answer = async (request: Request) => {
    const url = new URL(request.url);
    const at = PATH.exec(url.pathname);
    const signed =
      at !== null &&
      (await verifyForward(
        `key-${id}`,
        {
          method: request.method,
          plugin: at[1]!,
          computer: id,
          path: `${url.pathname}${url.search}`,
        },
        request.headers.get(FORWARD_HEADER),
        now(),
      ));
    const mcp = at === null ? undefined : served.get(at[1] as Kept);
    if (!signed || mcp === undefined || at[2] !== '/mcp')
      return new Response(null, { status: 401 });
    const text = request.method === 'POST' ? await request.text() : '';
    const body = text === '' ? null : (JSON.parse(text) as Rpc);
    heard.push({ computer: id, plugin: at[1]!, method: request.method, body });
    return body === null ? new Response(null, { status: 400 }) : mcp(body);
  };
  return { answer, close: () => Promise.resolve() };
};
