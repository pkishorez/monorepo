import { Schema } from 'effect';
import {
  Risk,
  RISK_META,
  riskOfHints,
} from '@kestack/connect-plugin-contract/shared';
import type { Tool } from '../../door/contract/index.js';
import { Target, type TargetTool } from '../contract/index.js';

const isRisk = Schema.is(Risk);

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const PREFIX_SPLIT = '__';

export const riskOf = (tool: Tool) => {
  const meta = tool._meta?.[RISK_META];
  if (isRisk(meta)) return meta;
  const hints = tool.annotations ?? {};
  return riskOfHints({
    readOnlyHint: hints['readOnlyHint'] === true ? true : undefined,
    destructiveHint: hints['destructiveHint'] === true ? true : undefined,
  });
};

const withoutComputer = (tool: Tool): Tool => {
  const properties = isObject(tool.inputSchema['properties'])
    ? { ...tool.inputSchema['properties'] }
    : {};
  delete properties[Target.COMPUTER];
  const required = Array.isArray(tool.inputSchema['required'])
    ? (tool.inputSchema['required'] as ReadonlyArray<unknown>).filter(
        (key) => key !== Target.COMPUTER,
      )
    : [];
  const { required: _, ...rest } = tool.inputSchema;
  return {
    ...tool,
    inputSchema: {
      ...rest,
      type: 'object',
      properties,
      ...(required.length === 0 ? {} : { required }),
    },
  };
};

export const targetToolOf = (tool: Tool, name = tool.name): TargetTool => {
  const risk = riskOf(tool);
  return {
    ...withoutComputer(tool),
    name,
    risk,
    query: tool.annotations?.['readOnlyHint'] === true,
  };
};

export const ofPlugin = (
  tools: ReadonlyArray<Tool>,
  plugin: string,
): ReadonlyArray<TargetTool> =>
  tools.flatMap((tool) =>
    tool.name.startsWith(`${plugin}${PREFIX_SPLIT}`)
      ? [
          targetToolOf(
            tool,
            tool.name.slice(plugin.length + PREFIX_SPLIT.length),
          ),
        ]
      : [],
  );

export const toolsOf = (result: unknown): ReadonlyArray<Tool> =>
  isObject(result) && Array.isArray(result['tools'])
    ? (result['tools'].filter(
        (tool) =>
          isObject(tool) &&
          typeof tool['name'] === 'string' &&
          isObject(tool['inputSchema']),
      ) as ReadonlyArray<Tool>)
    : [];
