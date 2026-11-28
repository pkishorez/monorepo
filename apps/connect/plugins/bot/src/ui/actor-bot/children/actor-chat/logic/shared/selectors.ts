import type { DataOf } from '@kestack/kabuki/types';
import type {
  Mcp,
  McpPick,
  Session,
} from '../../../../../../server/rpc/bot/contract/index.ts';
import type { ChatShape, Tool } from './shape.ts';

type Data = DataOf<typeof ChatShape>;
type Shown = Session | null | undefined;

const computerNameIn = (
  mcps: ReadonlyArray<Mcp>,
  computer: string,
  fallback: string,
) => mcps.find((each) => each.computer === computer)?.computerName ?? fallback;

export const titleOf = (session: Shown) => {
  const title = session?.title.trim() ?? '';
  return title === '' ? 'New chat' : title;
};

export const isRunning = (session: Shown) => session?.state === 'running';

export const pickedOf = (session: Shown) => session?.mcps ?? [];

export const mcpCountOf = (picked: ReadonlyArray<McpPick>) => {
  if (picked.length === 0) return 'no MCPs';
  return picked.length === 1 ? '1 MCP' : `${picked.length} MCPs`;
};

export const isSending = ({ model }: Data) => model.sending.length > 0;

export const isOpen = (session: Shown) => (session ?? null) !== null;

export const isGone = (session: Shown, loading: boolean | undefined) =>
  loading === false && session === null;

export const problemOf = ({ model }: Data, session: Shown) =>
  model.problem ?? session?.problem ?? null;

const computerOf = ({ model, props }: Data, computer: string) =>
  computerNameIn(
    model.mcps,
    computer,
    computer === model.computer ? props.computerName : 'another Computer',
  );

export const chipOf = (data: Data, pick: McpPick) =>
  `${pick.plugin} · ${computerOf(data, pick.computer)}`;

export const toolLineOf = (data: Data, tool: Tool) => {
  const where =
    tool.computer === ''
      ? ''
      : ` on ${computerOf(data, tool.computer)} · ${tool.plugin}`;
  if (tool.failed) return `${tool.tool} failed${where}`;
  if (tool.output === null) return `Using ${tool.tool}${where}`;
  return `Used ${tool.tool}${where}`;
};
