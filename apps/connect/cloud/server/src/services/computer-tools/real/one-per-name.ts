import { Effect } from 'effect';
import type { OfferedTool } from '../contract/index.ts';
import {
  askingWhich,
  sayWhich,
  whichAsked,
} from '@kestack/connect-contracts/mcp';
import { McpSchema } from 'effect/ai';

export interface ToolOnComputer extends OfferedTool {
  readonly computer: string;
}

const choosing = (same: ReadonlyArray<ToolOnComputer>): OfferedTool => {
  const [first, ...others] = same as [ToolOnComputer, ...ToolOnComputer[]];
  const computers = same.map(({ computer }) => computer);
  return {
    tool: askingWhich(
      new McpSchema.Tool({
        ...first.tool,
        annotations: {
          ...first.tool.annotations,
          readOnlyHint: same.every(
            ({ tool }) => tool.annotations?.readOnlyHint === true,
          ),
        },
      }),
      computers,
    ),
    ...(first.page !== undefined && { page: first.page }),
    call: (given) => {
      const { which, args } = whichAsked(given);
      const chosen =
        which === undefined && others.length === 0
          ? first
          : same.find(({ computer }) => computer === which);
      return chosen === undefined
        ? Effect.succeed(sayWhich(computers))
        : chosen.call(args);
    },
  };
};

export const onePerName = (
  tools: ReadonlyArray<ToolOnComputer>,
): ReadonlyArray<OfferedTool> =>
  [...Map.groupBy(tools, ({ tool }) => tool.name).values()].map(choosing);
