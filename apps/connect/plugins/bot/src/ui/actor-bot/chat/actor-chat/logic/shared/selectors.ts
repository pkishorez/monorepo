import type { InstanceOf } from '@kestack/kabuki/types';
import { WEB_ON } from '@kestack/connect-plugin-bot/api';
import { flatOf, keyOf } from '@kestack/connect/plugin/ui';
import {
  blockOf,
  onlineOf,
  statusLineOf,
  toolsLineOf,
} from '../../../../logic/shared/index.ts';
import type { Message } from '../../../../logic/shared/index.ts';
import type { ChatShape, Tool } from './shape.ts';

type Data = InstanceOf<typeof ChatShape>;

export const placeOf = ({ data, model }: Data) => {
  const instances = data.instances.value;
  const instance =
    instances === null
      ? null
      : (flatOf(instances).find((each) => keyOf(each) === model.key) ?? null);
  return {
    computerName: instance?.computerName ?? 'its Computer',
    block: instances === null ? null : blockOf(onlineOf(instances), instance),
    status: statusLineOf(instance?.status ?? null),
    failed: instance?.status?._tag === 'Failed',
    savedAt: instances?.savedAt ?? null,
  };
};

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

export const webOf = (data: Data) => chatOf(data)?.web ?? WEB_ON;

export const subtitleOf = (data: Data) =>
  `${placeOf(data).computerName} · ${toolsLineOf(webOf(data), pickedOf(data).length)}`;

export const isGone = (data: Data) =>
  data.data.chat.value._tag === 'Success' && chatOf(data) === null;

export const isWritable = (data: Data) => placeOf(data).block === null;

export const reasonOf = (data: Data) => {
  const place = placeOf(data);
  switch (place.block) {
    case null:
      return null;
    case 'Offline':
      return 'You’re offline. You can send messages once you’re back.';
    case 'Away':
      return `You can send messages once ${place.computerName} is back.`;
    case 'NotRunning':
      return `You can send messages once bot runs on ${place.computerName} again.`;
  }
};

export const checkedAtOf = ({ data }: Data) => {
  const result = data.messages.value;
  return result._tag === 'Success' ? (result.at ?? null) : null;
};

export const sentOf = ({ model }: Data) =>
  model.sending.at(-1) ?? model.delivered;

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
      ? placeOf(data).computerName
      : tool.computer);
  return `${computer} / ${tool.instance}`;
};

const argsOf = (input: string): Record<string, unknown> => {
  try {
    const parsed: unknown = JSON.parse(input);
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
};

const firstLine = (value: unknown) =>
  typeof value === 'string' ? value.trim().split('\n', 1)[0]! : '';

const firstArgOf = (input: string) =>
  firstLine(
    Object.values(argsOf(input)).find((value) => typeof value === 'string'),
  );

const pageOf = (url: string) => {
  try {
    const at = new URL(url);
    const path = at.pathname === '/' ? '' : at.pathname;
    return `${at.host.replace(/^www\./, '')}${path}`;
  } catch {
    return url;
  }
};

const stepOf = (tool: Tool) => {
  if (tool.failed) return 'failed';
  return tool.output === null ? 'running' : 'done';
};

const searchLineOf = (tool: Tool) => {
  const query = firstLine(argsOf(tool.input)['query']);
  const what = query === '' ? '' : ` for “${query}”`;
  switch (stepOf(tool)) {
    case 'running':
      return `Searching the web${what}`;
    case 'done':
      return `Searched the web${what}`;
    case 'failed':
      return `Couldn’t search the web${what}`;
  }
};

const fetchLineOf = (tool: Tool) => {
  const url = firstLine(argsOf(tool.input)['url']);
  const page = url === '' ? 'a web page' : pageOf(url);
  switch (stepOf(tool)) {
    case 'running':
      return `Reading ${page}`;
    case 'done':
      return `Read ${page}`;
    case 'failed':
      return `Couldn’t read ${page}`;
  }
};

export const toolLineOf = (tool: Tool) => {
  if (tool.computer !== '') return `${tool.plugin} · ${tool.tool}`;
  if (tool.tool === 'WebSearch') return searchLineOf(tool);
  if (tool.tool === 'WebFetch') return fetchLineOf(tool);
  return `${tool.tool} ${firstArgOf(tool.input)}`.trim();
};

const isWeb = (tool: Tool) =>
  tool.computer === '' &&
  (tool.tool === 'WebSearch' || tool.tool === 'WebFetch');

const timesOf = (count: number) => {
  if (count === 1) return 'once';
  if (count === 2) return 'twice';
  return `${count} times`;
};

const countOf = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? '' : 's'}`;

const listOf = (parts: ReadonlyArray<string>) =>
  parts.length < 2
    ? (parts[0] ?? '')
    : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;

const doneLineOf = (tools: ReadonlyArray<Tool>) => {
  const searches = tools.filter(
    (tool) => isWeb(tool) && tool.tool === 'WebSearch',
  ).length;
  const pages = tools.filter(
    (tool) => isWeb(tool) && tool.tool === 'WebFetch',
  ).length;
  const others = tools.length - searches - pages;
  const line = listOf([
    ...(searches === 0 ? [] : [`searched the web ${timesOf(searches)}`]),
    ...(pages === 0 ? [] : [`read ${countOf(pages, 'page')}`]),
    ...(others === 0 ? [] : [`used ${countOf(others, 'tool')}`]),
  ]);
  return line.charAt(0).toUpperCase() + line.slice(1);
};

type ToolsStep = 'running' | 'done' | 'failed';

export const toolsSummaryOf = (tools: ReadonlyArray<Tool>) => {
  const running = tools.findLast((tool) => stepOf(tool) === 'running');
  const failed = tools.filter((tool) => tool.failed).length;
  const step: ToolsStep =
    running !== undefined ? 'running' : failed > 0 ? 'failed' : 'done';
  return {
    line:
      running !== undefined
        ? toolLineOf(running)
        : tools.length === 1
          ? toolLineOf(tools[0]!)
          : doneLineOf(tools),
    failed: failed === 0 || tools.length === 1 ? null : `${failed} failed`,
    step,
    web: tools.every(isWeb),
  };
};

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

export const answerOf = (message: Message) =>
  message.parts
    .flatMap((part) => (part._tag === 'Text' ? [part.text.trim()] : []))
    .filter((text) => text !== '')
    .join('\n\n');

export const textOf = (message: Message) =>
  message.parts.map((part) => (part._tag === 'Text' ? part.text : '')).join('');
