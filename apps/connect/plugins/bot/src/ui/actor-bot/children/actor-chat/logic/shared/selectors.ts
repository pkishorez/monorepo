import type { InstanceOf } from '@kestack/kabuki/types';
import { mcpCountOf } from '../../../../logic/shared/index.ts';
import type { Message } from '../../../../logic/shared/index.ts';
import type { ChatShape, Tool } from './shape.ts';

type Data = InstanceOf<typeof ChatShape>;

export const chatOf = ({ data }: Data) => {
  const result = data.chat.value;
  return result._tag === 'Pending' ? null : (result.value?.[0] ?? null);
};

export const isLoading = ({ data }: Data) =>
  data.chat.value._tag === 'Pending' || data.messages.value._tag === 'Pending';

export const messagesOf = ({ data }: Data) => {
  const result = data.messages.value;
  return result._tag === 'Pending' ? [] : (result.value ?? []);
};

export const titleOf = (data: Data) => {
  const title = chatOf(data)?.title.trim() ?? '';
  return title === '' ? 'New chat' : title;
};

export const isRunning = (data: Data) => chatOf(data)?.state === 'running';

export const pickedOf = (data: Data) => chatOf(data)?.mcps ?? [];

export const subtitleOf = (data: Data) =>
  `${data.props.computerName} · ${mcpCountOf(pickedOf(data).length)}`;

export const isGone = (data: Data) =>
  data.data.chat.value._tag === 'Success' && chatOf(data) === null;

export const isWritable = ({ props }: Data) => props.block === null;

export const reasonOf = ({ props }: Data) => {
  switch (props.block) {
    case null:
      return null;
    case 'Offline':
      return 'You’re offline. You can send messages once you’re back.';
    case 'Away':
      return `You can send messages once ${props.computerName} is back.`;
    case 'NotRunning':
      return `You can send messages once bot runs on ${props.computerName} again.`;
  }
};

export const checkedAtOf = ({ data }: Data) => {
  const result = data.messages.value;
  return result._tag === 'Success' ? (result.at ?? null) : null;
};

export const problemOf = (data: Data) =>
  data.model.problem ?? chatOf(data)?.problem ?? null;

export const toolPlaceOf = (data: Data, tool: Tool) => {
  if (tool.computer === '') return null;
  const found = data.model.mcps.find(
    (mcp) =>
      mcp.computer === tool.computer &&
      mcp.plugin === tool.plugin &&
      mcp.instance === tool.instance,
  );
  const computer =
    found?.computerName ??
    (data.model.key.startsWith(`${tool.computer}/`)
      ? data.props.computerName
      : tool.computer);
  return `${computer} / ${tool.instance}`;
};

const firstArgOf = (input: string) => {
  try {
    const parsed: unknown = JSON.parse(input);
    if (typeof parsed !== 'object' || parsed === null) return '';
    const found = Object.values(parsed).find(
      (value) => typeof value === 'string',
    );
    return typeof found === 'string' ? found.split('\n', 1)[0]! : '';
  } catch {
    return '';
  }
};

export const toolLineOf = (tool: Tool) =>
  tool.computer === ''
    ? `${tool.tool} ${firstArgOf(tool.input)}`.trim()
    : `${tool.plugin} · ${tool.tool}`;

type Run =
  | { readonly _tag: 'Text'; readonly text: string; readonly at: number }
  | { readonly _tag: 'Tools'; readonly tools: Tool[]; readonly at: number };

export const runsOf = (message: Message) => {
  const runs: Run[] = [];
  message.parts.forEach((part, at) => {
    const last = runs.at(-1);
    if (part._tag === 'Text') runs.push({ _tag: 'Text', text: part.text, at });
    else if (last?._tag === 'Tools') last.tools.push(part);
    else runs.push({ _tag: 'Tools', tools: [part], at });
  });
  return runs;
};

export const textOf = (message: Message) =>
  message.parts.map((part) => (part._tag === 'Text' ? part.text : '')).join('');
