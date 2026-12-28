import { Effect } from 'effect';
import { McpSchema } from 'effect/ai';
import type { OfferedTool } from '../contract/index.ts';

const WHICH = 'onComputer';

export interface ToolOnComputer extends OfferedTool {
  readonly computer: string;
}

export const failed = (why: string) =>
  new McpSchema.CallToolResult({
    isError: true,
    content: [{ type: 'text', text: why }],
  });

const askingWhich = (
  tool: McpSchema.Tool,
  computers: ReadonlyArray<string>,
  readOnlyHint: boolean,
) => {
  const { properties = {}, required = [] } = tool.inputSchema as {
    readonly properties?: Readonly<Record<string, unknown>>;
    readonly required?: ReadonlyArray<string>;
  };
  return new McpSchema.Tool({
    ...tool,
    annotations: { ...tool.annotations, readOnlyHint },
    inputSchema: {
      ...tool.inputSchema,
      type: 'object',
      properties: {
        ...properties,
        [WHICH]: {
          type: 'string',
          enum: [...computers],
          description: 'The computer to do this on. Each has its own data.',
        },
      },
      required: [...required, WHICH],
    },
  });
};

const choosing = (same: ReadonlyArray<ToolOnComputer>): OfferedTool => {
  const [first, ...others] = same as [ToolOnComputer, ...ToolOnComputer[]];
  const computers = same.map(({ computer }) => computer);
  return {
    tool:
      others.length === 0
        ? first.tool
        : askingWhich(
            first.tool,
            computers,
            same.every(({ tool }) => tool.annotations?.readOnlyHint === true),
          ),
    call: ({ [WHICH]: which, ...args }) => {
      const chosen =
        which === undefined && others.length === 0
          ? first
          : same.find(({ computer }) => computer === which);
      return chosen === undefined
        ? Effect.succeed(
            failed(`Say ${WHICH}: one of ${computers.join(', ')}.`),
          )
        : chosen.call(args);
    },
  };
};

export const onePerName = (
  tools: ReadonlyArray<ToolOnComputer>,
): ReadonlyArray<OfferedTool> =>
  [...Map.groupBy(tools, ({ tool }) => tool.name).values()].map(choosing);
