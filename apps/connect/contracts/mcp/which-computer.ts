import { McpSchema } from 'effect/ai';

const WHICH = 'onComputer';

export interface NamedComputer {
  readonly computerId: string;
  readonly name: string;
}

export const nameApart = (
  computers: ReadonlyArray<NamedComputer>,
  { computerId, name }: NamedComputer,
) =>
  computers.filter((other) => other.name === name).length > 1
    ? `${name} (${computerId.slice(0, 8)})`
    : name;

export const withArgument = (
  tool: McpSchema.Tool,
  name: string,
  schema: Readonly<Record<string, unknown>>,
) => {
  const { properties = {}, required = [] } = tool.inputSchema as {
    readonly properties?: Readonly<Record<string, unknown>>;
    readonly required?: ReadonlyArray<string>;
  };
  return new McpSchema.Tool({
    ...tool,
    inputSchema: {
      ...tool.inputSchema,
      type: 'object',
      properties: { ...properties, [name]: schema },
      required: [...required, name],
    },
  });
};

export const askingWhich = (
  tool: McpSchema.Tool,
  computers: ReadonlyArray<string>,
) =>
  computers.length < 2
    ? tool
    : withArgument(tool, WHICH, {
        type: 'string',
        enum: [...computers],
        description:
          'The computer to do this on. Each has its own data, so ask each of them to see all of it.',
      });

export const whichAsked = ({
  [WHICH]: which,
  ...args
}: Readonly<Record<string, unknown>>) => ({ which, args });

export const failed = (why: string) =>
  new McpSchema.CallToolResult({
    isError: true,
    content: [{ type: 'text', text: why }],
  });

export const sayWhich = (computers: ReadonlyArray<string>) =>
  failed(`Say ${WHICH}: one of ${computers.join(', ')}.`);
