import { Effect, Layer, Schema, Stream } from 'effect';
import { McpServer, Tool, Toolkit } from 'effect/ai';
import type { Entity as Saved } from '@kestack/std-toolkit/core';
import { ShownCards } from '../connect/index.ts';
import { Refused } from '../app-contract/index.ts';
import type {
  AppContract,
  AppParts,
  Collection,
} from '../app-contract/index.ts';
import { changesAfter } from './changes.ts';
import { handlersOf } from './handlers.ts';
import type { AppHandlers, ReadyHandlers } from './handlers.ts';

const PAGE = 50;

const CARDS = 10;

const TITLE = 120;

const LINE = 80;

const cutAt = (most: number, text: string) => {
  const letters = [...text];
  return letters.length > most
    ? `${letters
        .slice(0, most - 1)
        .join('')
        .trimEnd()}…`
    : text;
};

const Page = {
  skip: Schema.Int.pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(0)),
  ).annotateKey({
    description: `How many to pass over, for the ${PAGE} after them`,
  }),
};

const inWords = (name: string) =>
  name.replace(/(?<=[a-z0-9])(?=[A-Z])/g, '_').toLowerCase();

const kept = (saved: ReadonlyArray<Saved<object>>) =>
  saved.filter(({ meta }) => !meta._d).map(({ value }) => value);

const pageOf = (saved: ReadonlyArray<Saved<object>>, skip: number) => {
  const rows = kept(saved).reverse();
  return { rows: rows.slice(skip, skip + PAGE), total: rows.length };
};

const objectOf = (fields: Schema.Struct.Fields): Tool.Any['parametersSchema'] =>
  Object.keys(fields).length === 0 ? Tool.EmptyParams : Schema.Struct(fields);

interface OwnTool {
  readonly tool: Tool.Any;
  readonly run: (
    handlers: ReadyHandlers,
  ) => (input: any) => Effect.Effect<unknown, Refused>;
}

const cardsTool = (
  name: string,
  { entity, mcp, card }: Collection,
): OwnTool | null => {
  if (card === null || mcp === null) return null;
  const { idField } = entity;
  const ids = `${idField}s`;
  return {
    tool: Tool.make(`show_${inWords(name)}`, {
      description: `Shows the User some of these as cards in their chat, each opening the App: ${mcp} Only in the Assistant of Connect; anywhere else, write them yourself.`,
      parameters: Schema.Struct({
        [ids]: Schema.Array(Schema.String)
          .check(Schema.isMinLength(1), Schema.isMaxLength(CARDS))
          .annotate({
            description: `The ${idField} of each, in the order to show them, ${CARDS} at most.`,
          }),
      }),
      success: ShownCards,
      failure: Refused,
    }).annotate(Tool.Readonly, true),
    run:
      ({ feed }) =>
      ({ [ids]: asked = [] }: Readonly<Record<string, readonly string[]>>) =>
        Effect.gen(function* () {
          const rows = new Map(
            kept(yield* changesAfter(feed(name), null)).map((row) => [
              (row as Readonly<Record<string, unknown>>)[idField],
              row,
            ]),
          );
          const cards = [...new Set(asked)].flatMap((id) => {
            const row = rows.get(id);
            if (row === undefined) return [];
            const { title, line = null, picture = null } = card(row as never);
            return [
              {
                id,
                title: cutAt(TITLE, title),
                line: line === null ? null : cutAt(LINE, line),
                picture,
              },
            ];
          });
          return cards.length === 0
            ? yield* new Refused({ why: `None has such a ${idField}` })
            : { collection: name, cards };
        }),
  };
};

const toolOf = (name: string, part: AppParts[string]): OwnTool | null => {
  if (part.mcp === null) return null;
  switch (part.kind) {
    case 'collection':
      return {
        tool: Tool.make(`list_${inWords(name)}`, {
          description: `${part.mcp} Gives ${PAGE} at a time, the last changed first.`,
          parameters: Schema.Struct(Page),
          success: Schema.Struct({
            rows: Schema.Array(Schema.Struct(part.entity.fields)),
            total: Schema.Int,
          }),
          failure: Refused,
        }).annotate(Tool.Readonly, true),
        run:
          ({ feed }) =>
          ({ skip }: { readonly skip: number }) =>
            Effect.map(changesAfter(feed(name), null), (saved) =>
              pageOf(saved, skip),
            ),
      };
    case 'single':
      return {
        tool: Tool.make(`read_${inWords(name)}`, {
          description: part.mcp,
          parameters: objectOf(part.input),
          success: part.output,
          failure: Refused,
        }).annotate(Tool.Readonly, true),
        run: ({ answer, follow }) =>
          part.live
            ? (input) =>
                Stream.runHead(follow(name)(input)).pipe(
                  Effect.flatMap(Effect.fromOption),
                  Effect.catchTag('NoSuchElementError', () =>
                    Effect.fail(new Refused({ why: 'There is nothing yet' })),
                  ),
                )
            : answer(name),
      };
    case 'mutation': {
      const { changes } = part;
      return {
        tool: Tool.make(inWords(name), {
          description: part.mcp.description,
          parameters: objectOf(part.input),
          success: objectOf(changes === null ? {} : changes.fields),
          failure: Refused,
        }).annotate(Tool.Destructive, part.mcp.does === 'delete'),
        run:
          ({ answer }) =>
          (input) =>
            Effect.map(answer(name)(input), (saved) =>
              changes === null ? {} : (saved as Saved<object>).value,
            ),
      };
    }
  }
};

export const toolsLayer = <Parts extends AppParts>(
  contract: AppContract<Parts>,
): Layer.Layer<never, never, AppHandlers<Parts> | McpServer.McpServer> => {
  const own = Object.entries(contract.parts).flatMap(([name, part]) =>
    [
      toolOf(name, part),
      part.kind === 'collection' ? cardsTool(name, part) : null,
    ].filter((tool) => tool !== null),
  );
  const toolkit = Toolkit.make(...own.map(({ tool }) => tool));
  return McpServer.toolkit(toolkit).pipe(
    Layer.provide(
      toolkit.toLayer(
        Effect.map(
          handlersOf<Parts>(),
          (handlers) =>
            Object.fromEntries(
              own.map(({ tool, run }) => [tool.name, run(handlers)]),
            ) as never,
        ),
      ),
    ),
  ) as never;
};
