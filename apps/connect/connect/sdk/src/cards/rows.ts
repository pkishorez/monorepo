import { Schema } from 'effect';
import { jsonSchema, rowSchema, TOOL_NAMES } from '../app-contract/index.ts';
import type {
  AppContract,
  Entity,
  Input,
  Mutation,
} from '../app-contract/index.ts';
import { ShownCards } from '../connect/index.ts';

export type Row = Readonly<Record<string, unknown>>;

export interface Seen {
  readonly collection: string;
  readonly rows: ReadonlyArray<Row>;
  readonly problem: string | null;
}

interface Answer {
  readonly structuredContent?: unknown;
  readonly isError?: boolean;
  readonly content?: ReadonlyArray<{ readonly text?: string }>;
}

export type CallTool = (name: string, args: Row) => Promise<unknown>;

interface Shown {
  readonly app: string | null;
  readonly collection: string;
  readonly entity: Entity;
  readonly ids: ReadonlyArray<string>;
}

interface Pending {
  readonly id: unknown;
  readonly patch: Row | null;
}

const readShown = Schema.decodeUnknownSync(ShownCards);

const contentOf = ({ structuredContent, isError, content }: Answer) => {
  if (isError === true)
    throw new Error(content?.[0]?.text ?? 'The App did not do it');
  return structuredContent;
};

const withPending = (
  rows: ReadonlyArray<Row>,
  idField: string,
  pending: ReadonlyArray<Pending>,
) =>
  pending.reduce(
    (now, { id, patch }) =>
      patch === null
        ? now.filter((row) => row[idField] !== id)
        : now.map((row) => (row[idField] === id ? { ...row, ...patch } : row)),
    rows,
  );

export const cardRows = (contract: AppContract<any>, callTool: CallTool) => {
  let shown: Shown | null = null;
  let asked: Row = {};
  let saved: ReadonlyArray<Row> = [];
  let pending: ReadonlyArray<Pending> = [];
  let problem: string | null = null;
  let changes = 0;
  let seen: Seen | null = null;
  const watchers = new Set<() => void>();

  const say = () => {
    if (shown === null) return;
    const { collection, entity } = shown;
    seen = {
      collection,
      problem,
      rows: withPending(saved, entity.idField, pending),
    };
    for (const watcher of watchers) watcher();
  };

  const call = async (app: string | null, tool: string, args: Row) => {
    const { onComputer } = asked;
    const answer = await callTool(app === null ? tool : `${app}_${tool}`, {
      ...args,
      ...(onComputer !== undefined && { onComputer }),
    });
    return contentOf(answer as Answer);
  };

  const take = (answer: unknown) => {
    const { app = null, collection, cards, rows = [] } = readShown(answer);
    const { entity } = contract.parts[collection];
    const decode = Schema.decodeUnknownSync(rowSchema(entity));
    saved = rows.map((row) => decode(row) as Row);
    shown ??= { app, collection, entity, ids: cards.map(({ id }) => id) };
    say();
  };

  const refresh = async () => {
    if (shown === null || pending.length > 0) return;
    const { app, collection, entity, ids } = shown;
    const before = changes;
    try {
      const now = await call(app, TOOL_NAMES.show(collection), {
        [`${entity.idField}s`]: ids,
      });
      if (changes === before) take(now);
    } catch {
      return;
    }
  };

  const change = async (name: string, input: Row) => {
    if (shown === null) return;
    const { app, entity } = shown;
    const { idField } = entity;
    const part: Mutation<any, any> = contract.parts[name];
    const given = Schema.Struct(part.input as Input).make(input) as Row;
    const id = given[idField];
    const isDelete = part.mcp?.does === 'delete';
    const one = {
      id: part.changes?.name === entity.name ? id : null,
      patch: isDelete ? null : given,
    };
    changes += 1;
    pending = [...pending, one];
    problem = null;
    say();
    try {
      const answer = await call(
        app,
        TOOL_NAMES.change(name),
        Schema.encodeUnknownSync(jsonSchema(part.input))(given) as Row,
      );
      if (one.id !== null)
        saved = isDelete
          ? saved.filter((row) => row[idField] !== id)
          : saved.map((row) =>
              row[idField] === id
                ? (Schema.decodeUnknownSync(rowSchema(entity))(answer) as Row)
                : row,
            );
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
    changes += 1;
    pending = pending.filter((other) => other !== one);
    say();
    await refresh();
  };

  return {
    ask: (args: Row) => {
      asked = args;
    },
    show: (answer: Answer) => take(contentOf(answer)),
    refresh,
    change,
    seen: () => seen,
    watch: (watcher: () => void) => {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    },
  };
};

export type CardRows = ReturnType<typeof cardRows>;
