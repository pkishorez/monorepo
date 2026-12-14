import { Effect, Exit, Schema, Scope } from 'effect';
import { Action, Plugin } from '@kestack/connect-plugin';
import { Plugin as Server } from '@kestack/connect-plugin/server';
import {
  FORWARD_HEADER,
  verifyForward,
} from '@kestack/connect-protocol/forward';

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

const TodosPlugin = kept('todos', 'todo');
const NotesPlugin = kept('notes', 'note');

const todosOn = (computer: string) => {
  const items: Array<typeof Item.Type> = [];
  return Server.server(TodosPlugin, {
    handlers: {
      add_todo: ({ text }) =>
        Effect.sync(() => {
          const item = { text, at: computer };
          items.push(item);
          return item;
        }),
      list_todos: () => Effect.sync(() => ({ items: [...items] })),
      count: () => Effect.sync(() => items.length),
    },
  });
};

const notesOn = (computer: string) => {
  const items: Array<typeof Item.Type> = [];
  return Server.server(NotesPlugin, {
    handlers: {
      add_note: ({ text }) =>
        Effect.sync(() => {
          const item = { text, at: computer };
          items.push(item);
          return item;
        }),
      list_notes: () => Effect.sync(() => ({ items: [...items] })),
      count: () => Effect.sync(() => items.length),
    },
  });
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
  plugins: ReadonlyArray<'todos' | 'notes'>,
  heard: Array<Heard>,
  now: () => number,
) => {
  const scope = Effect.runSync(Scope.make());
  const served = new Map<string, (request: Request) => Promise<Response>>();
  for (const plugin of plugins) {
    const mcp = await Effect.runPromise(
      Scope.provide(
        plugin === 'todos'
          ? Effect.map(Server.test(TodosPlugin, todosOn(id)), ({ mcp }) => mcp)
          : Effect.map(Server.test(NotesPlugin, notesOn(id)), ({ mcp }) => mcp),
        scope,
      ),
    );
    served.set(plugin, mcp);
  }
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
    const mcp = at === null ? undefined : served.get(at[1]!);
    if (!signed || mcp === undefined)
      return new Response(null, { status: 401 });
    const text = request.method === 'POST' ? await request.text() : '';
    heard.push({
      computer: id,
      plugin: at![1]!,
      method: request.method,
      body: text === '' ? null : JSON.parse(text),
    });
    return mcp(
      new Request(`http://plugin${at![2]!}`, {
        method: request.method,
        headers: request.headers,
        ...(text === '' ? {} : { body: text }),
      }),
    );
  };
  return {
    answer,
    close: () => Effect.runPromise(Scope.close(scope, Exit.void)),
  };
};
