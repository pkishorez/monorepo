import { Option, Schema } from 'effect';
import {
  Risk,
  RISK_META,
  riskOfHints,
  type ToolHints,
} from '@kestack/connect-plugin-contract/shared';
import {
  COMPUTER_ARGUMENT,
  COMPUTERS_TOOL,
} from '@kestack/connect-cloud-contract/hub';

export const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'] as const;

const Json = Schema.Record(Schema.String, Schema.Unknown);
type Json = typeof Json.Type;

const open = <Fields extends Schema.Struct.Fields>(fields: Fields) =>
  Schema.StructWithRest(Schema.Struct(fields), [Json]);

const Id = Schema.Union([Schema.String, Schema.Number]);
export type Id = typeof Id.Type;

export const Message = open({
  jsonrpc: Schema.Literal('2.0'),
  id: Schema.optionalKey(Id),
  method: Schema.String,
  params: Schema.optionalKey(Json),
});
export type Message = typeof Message.Type;

export const Reply = open({
  jsonrpc: Schema.Literal('2.0'),
  id: Schema.NullOr(Id),
  result: Schema.optionalKey(Json),
  error: Schema.optionalKey(Json),
});
export type Reply = typeof Reply.Type;

const Tool = open({ name: Schema.String, inputSchema: Json });
type Tool = typeof Tool.Type;

const ToolList = open({ tools: Schema.Array(Tool) });

const CallParams = open({
  name: Schema.String,
  arguments: Schema.optionalKey(Json),
});
export type CallParams = typeof CallParams.Type;

const Discovered = open({ instructions: Schema.optionalKey(Schema.String) });

const Requested = Schema.Struct({ protocolVersion: Schema.String });

const decoded =
  <S extends Schema.Top & { readonly DecodingServices: never }>(schema: S) =>
  (input: unknown): S['Type'] | null =>
    Option.getOrNull(Schema.decodeUnknownOption(schema)(input));

export const messageOf = decoded(Schema.fromJsonString(Message));
export const replyOf = decoded(Schema.fromJsonString(Reply));
export const toolsOf = decoded(ToolList);
export const callOf = decoded(CallParams);
export const discoveredOf = decoded(Discovered);
const requestedOf = decoded(Requested);

export interface Spot {
  readonly id: string;
  readonly name: string;
  readonly online: boolean;
}

export const answer = (id: Id | undefined, result: Json): Reply => ({
  jsonrpc: '2.0',
  id: id ?? null,
  result,
});

export const failure = (
  id: Id | undefined | null,
  code: number,
  message: string,
): Reply => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

export const toolFailure = (id: Id | undefined, why: string): Reply =>
  answer(id, { content: [{ type: 'text', text: why }], isError: true });

export const ownInitialize = (
  message: Message,
  server: { readonly name: string; readonly instructions: string },
): Reply => {
  const asked = requestedOf(message.params)?.protocolVersion ?? null;
  return answer(message.id, {
    protocolVersion:
      VERSIONS.find((version) => version === asked) ?? VERSIONS[0],
    capabilities: { tools: { listChanged: false } },
    serverInfo: { name: server.name, version: '1' },
    instructions: server.instructions,
  });
};

const spotsLine = (spots: ReadonlyArray<Spot>) =>
  spots.map(({ id, name }) => `${id} (${name})`).join(', ');

const PropertiesOf = Schema.Record(Schema.String, Schema.Unknown);
const RequiredOf = Schema.Array(Schema.String);

export const withComputer = (
  tool: Tool,
  spots: ReadonlyArray<Spot>,
  name: string = tool.name,
): Tool => {
  const properties = decoded(PropertiesOf)(tool.inputSchema['properties']);
  const required = (decoded(RequiredOf)(tool.inputSchema['required']) ?? [])
    .filter((each) => each !== COMPUTER_ARGUMENT)
    .concat(spots.length > 1 ? [COMPUTER_ARGUMENT] : []);
  return {
    ...tool,
    name,
    inputSchema: {
      ...tool.inputSchema,
      type: 'object',
      properties: {
        ...properties,
        [COMPUTER_ARGUMENT]: {
          type: 'string',
          enum: spots.map(({ id }) => id),
          description: `The id of the Computer to run it on: ${spotsLine(spots)}. ${spots.length > 1 ? 'Required' : 'Optional'}; call ${COMPUTERS_TOOL} to see which are online.`,
        },
      },
      ...(required.length === 0 ? {} : { required }),
    },
  };
};

const isRisk = Schema.is(Risk);

const hintsOf = decoded(
  Schema.Struct({
    readOnlyHint: Schema.optionalKey(Schema.Boolean),
    destructiveHint: Schema.optionalKey(Schema.Boolean),
  }),
);

export const withRisk = (tool: Tool): Tool => {
  const meta = decoded(Json)(tool['_meta']) ?? {};
  if (isRisk(meta[RISK_META])) return tool;
  const hints: ToolHints | undefined =
    hintsOf(tool['annotations']) ?? undefined;
  return { ...tool, _meta: { ...meta, [RISK_META]: riskOfHints(hints) } };
};

export const listedTools = (
  tools: ReadonlyArray<Tool>,
  spots: ReadonlyArray<Spot>,
  name: (tool: string) => string = (tool) => tool,
): ReadonlyArray<Tool> =>
  tools
    .filter((tool) => tool.name !== COMPUTERS_TOOL)
    .map((tool) => withRisk(withComputer(tool, spots, name(tool.name))));

const SpotSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    online: { type: 'boolean' },
  },
  required: ['id', 'name', 'online'],
};

export const computersTool = (about: string): Tool => ({
  name: COMPUTERS_TOOL,
  description: about,
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  outputSchema: {
    type: 'object',
    properties: { computers: { type: 'array', items: SpotSchema } },
    required: ['computers'],
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  _meta: { [RISK_META]: 'safe' },
});

export const computersAnswer = (
  id: Id | undefined,
  computers: ReadonlyArray<Json>,
): Reply =>
  answer(id, {
    content: [{ type: 'text', text: JSON.stringify(computers) }],
    structuredContent: { computers },
  });

export type Picked =
  | { readonly _tag: 'Picked'; readonly id: string }
  | { readonly _tag: 'Refused'; readonly why: string };

export const pick = (
  given: unknown,
  plugin: string,
  spots: ReadonlyArray<Spot>,
): Picked => {
  if (given !== undefined) {
    const found =
      typeof given === 'string'
        ? spots.find(({ id }) => id === given)
        : undefined;
    return found === undefined
      ? {
          _tag: 'Refused',
          why: `${String(given)} is not one of your Computers running ${plugin}. Pass ${COMPUTER_ARGUMENT} as one of: ${spotsLine(spots)}.`,
        }
      : { _tag: 'Picked', id: found.id };
  }
  const online = spots.filter((spot) => spot.online);
  if (online.length === 1) return { _tag: 'Picked', id: online[0]!.id };
  return {
    _tag: 'Refused',
    why:
      online.length === 0
        ? `No Computer running ${plugin} is online.`
        : `${plugin} runs on more than one online Computer. Pass ${COMPUTER_ARGUMENT} as one of: ${spotsLine(online)}.`,
  };
};

export const withoutComputer = (params: CallParams, name: string) => {
  const { [COMPUTER_ARGUMENT]: given, ...rest } = params.arguments ?? {};
  return { given, params: { ...params, name, arguments: rest } };
};
