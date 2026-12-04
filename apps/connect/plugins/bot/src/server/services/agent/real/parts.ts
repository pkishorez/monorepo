import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { Part } from '../../../../contract/index.ts';
import type { Servers } from './options.ts';

type Tool = Extract<Part, { readonly _tag: 'Tool' }>;

const NAMED = /^mcp__(.+?)__(.+)$/;

const whereOf = (servers: Servers, name: string) => {
  const named = NAMED.exec(name);
  const mcp = named === null ? undefined : servers.get(named[1]!);
  return mcp === undefined || named === null
    ? { computer: '', plugin: '', instance: '', tool: name }
    : {
        computer: mcp.computer,
        plugin: mcp.plugin,
        instance: mcp.instance,
        tool: named[2]!,
      };
};

const textOf = (content: unknown): string => {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((block: { readonly type?: unknown; readonly text?: unknown }) =>
      block.type === 'text' && typeof block.text === 'string'
        ? block.text
        : `[${String(block.type)}]`,
    )
    .join('\n');
};

export const partsBuilder = (servers: Servers) => {
  const parts: Array<Part> = [];
  const streamed = new Set<string>();
  const tools = new Map<string, number>();
  let blocks = new Map<number, number>();

  const tool = (id: string, name: string, input: string): Tool => ({
    _tag: 'Tool',
    id,
    ...whereOf(servers, name),
    input,
    output: null,
    failed: false,
  });
  const changeTool = (at: number, change: Partial<Tool>) => {
    parts[at] = { ...(parts[at] as Tool), ...change };
  };
  const addTool = (id: string, name: string, input: string) => {
    const at = tools.get(id);
    if (at !== undefined) return changeTool(at, { input });
    tools.set(id, parts.length);
    parts.push(tool(id, name, input));
  };

  const fromStream = (
    event: Extract<SDKMessage, { readonly type: 'stream_event' }>['event'],
  ): boolean => {
    switch (event.type) {
      case 'message_start':
        streamed.add(event.message.id);
        blocks = new Map();
        return false;
      case 'content_block_start': {
        const block = event.content_block;
        if (block.type === 'text') {
          blocks.set(event.index, parts.length);
          parts.push({ _tag: 'Text', text: block.text });
          return block.text !== '';
        }
        if (block.type !== 'tool_use') return false;
        addTool(block.id, block.name, '');
        blocks.set(event.index, tools.get(block.id)!);
        return true;
      }
      case 'content_block_delta': {
        const at = blocks.get(event.index);
        const part = at === undefined ? undefined : parts[at];
        if (at === undefined || part === undefined) return false;
        if (event.delta.type === 'text_delta' && part._tag === 'Text') {
          parts[at] = { _tag: 'Text', text: part.text + event.delta.text };
          return true;
        }
        if (event.delta.type === 'input_json_delta' && part._tag === 'Tool') {
          changeTool(at, { input: part.input + event.delta.partial_json });
          return true;
        }
        return false;
      }
      default:
        return false;
    }
  };

  const take = (record: SDKMessage): boolean => {
    if (record.type === 'stream_event')
      return record.parent_tool_use_id === null && fromStream(record.event);
    if (record.type === 'assistant' && record.parent_tool_use_id === null) {
      const seen = streamed.has(record.message.id);
      let changed = false;
      for (const block of record.message.content) {
        if (block.type === 'text' && !seen) {
          parts.push({ _tag: 'Text', text: block.text });
          changed = true;
        }
        if (block.type === 'tool_use') {
          addTool(block.id, block.name, JSON.stringify(block.input));
          changed = true;
        }
      }
      return changed;
    }
    if (record.type === 'user' && record.parent_tool_use_id === null) {
      const content = record.message.content;
      if (typeof content === 'string') return false;
      let changed = false;
      for (const block of content) {
        if (block.type !== 'tool_result') continue;
        const at = tools.get(block.tool_use_id);
        if (at === undefined) continue;
        changeTool(at, {
          output: textOf(block.content),
          failed: block.is_error === true,
        });
        changed = true;
      }
      return changed;
    }
    return false;
  };

  return {
    take,
    parts: (): ReadonlyArray<Part> =>
      parts.filter((part) => part._tag !== 'Text' || part.text !== ''),
  };
};
