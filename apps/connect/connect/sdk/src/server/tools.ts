import { Effect, Layer, Schema, Stream } from 'effect';
import { McpServer, Tool, Toolkit } from 'effect/ai';
import type { Entity as Saved } from '@kestack/std-toolkit/core';
import { Refused } from '../app-contract/index.ts';
import type { AppContract, AppParts } from '../app-contract/index.ts';
import { changesAfter } from './changes.ts';
import { handlersOf } from './handlers.ts';
import type { AppHandlers, ReadyHandlers } from './handlers.ts';

const PAGE = 50;

const Page = {
  skip: Schema.Int.pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(0)),
  ).annotateKey({
    description: `How many to pass over, for the ${PAGE} after them`,
  }),
};

const inWords = (name: string) =>
  name.replace(/(?<=[a-z0-9])(?=[A-Z])/g, '_').toLowerCase();

const pageOf = (saved: ReadonlyArray<Saved<object>>, skip: number) => {
  const rows = saved
    .filter(({ meta }) => !meta._d)
    .map(({ value }) => value)
    .reverse();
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
  const own = Object.entries(contract.parts).flatMap(
    ([name, part]) => toolOf(name, part) ?? [],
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
