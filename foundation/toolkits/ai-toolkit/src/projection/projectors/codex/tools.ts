import type { ItemCompleted } from '../../../harness/codex/contract/index.ts';
import {
  cut,
  json,
  oneLine,
  optional,
  type FileEdit,
  type Result,
  type Tool,
} from '../../shared/index.ts';

type Item = ItemCompleted['params']['item'];

export type ToolItem = Extract<
  Item,
  {
    readonly type:
      | 'commandExecution'
      | 'fileChange'
      | 'mcpToolCall'
      | 'dynamicToolCall'
      | 'collabAgentToolCall'
      | 'webSearch'
      | 'imageView'
      | 'imageGeneration';
  }
>;

const TOOLS = new Set<string>([
  'commandExecution',
  'fileChange',
  'mcpToolCall',
  'dynamicToolCall',
  'collabAgentToolCall',
  'webSearch',
  'imageView',
  'imageGeneration',
]);

export const isTool = (item: Item): item is ToolItem => TOOLS.has(item.type);

export const shellCommand = (command: string): string => {
  const wrapped = /^\S*\b(?:ba|z)?sh -lc (['"])([\s\S]*)\1$/.exec(command);
  if (wrapped === null) return command;
  const inner = wrapped[2] ?? '';
  return wrapped[1] === "'" ? inner.replaceAll(`'\\''`, `'`) : inner;
};

const HUNK = /^@@ /m;

const filesOf = (
  item: Extract<ToolItem, { readonly type: 'fileChange' }>,
): ReadonlyArray<FileEdit> =>
  item.changes.map((change): FileEdit => {
    const hunks = HUNK.test(change.diff);
    switch (change.kind.type) {
      case 'add':
        return hunks
          ? { path: change.path, op: 'write', patch: change.diff }
          : { path: change.path, op: 'write', after: change.diff };
      case 'delete':
        return hunks
          ? { path: change.path, op: 'delete', patch: change.diff }
          : { path: change.path, op: 'delete', before: change.diff };
      case 'update':
        return change.kind.move_path === null
          ? { path: change.path, op: 'edit', patch: change.diff }
          : {
              path: change.path,
              op: 'move',
              to: change.kind.move_path,
              patch: change.diff,
            };
    }
  });

const pathsTitle = (files: ReadonlyArray<FileEdit>): string =>
  files.length <= 1
    ? (files[0]?.path ?? '')
    : `${files[0]?.path ?? ''} +${files.length - 1} more`;

export const toolOf = (item: ToolItem): Tool => {
  const base = { type: 'tool' as const, id: item.id };
  switch (item.type) {
    case 'commandExecution': {
      const command = shellCommand(item.command);
      return {
        ...base,
        name: item.type,
        kind: 'command',
        title: oneLine(command),
        command,
        cwd: item.cwd,
      };
    }
    case 'fileChange': {
      const files = filesOf(item);
      return {
        ...base,
        name: item.type,
        kind: 'edit',
        title: oneLine(pathsTitle(files)),
        files,
      };
    }
    case 'mcpToolCall':
      return {
        ...base,
        name: `${item.server}/${item.tool}`,
        kind: 'mcp',
        title: oneLine(`${item.server}: ${item.tool}`),
        server: item.server,
        tool: item.tool,
        input: json(item.arguments),
      };
    case 'dynamicToolCall':
      return {
        ...base,
        name: item.tool,
        kind: 'other',
        title: oneLine(item.tool),
        input: json(item.arguments),
      };
    case 'collabAgentToolCall': {
      const agent = item.receiverThreadIds[0];
      return item.tool === 'spawnAgent'
        ? {
            ...base,
            name: item.tool,
            kind: 'agent',
            title: oneLine(item.prompt ?? 'Sub-agent'),
            prompt: item.prompt ?? '',
            ...optional('model', item.model ?? undefined),
            ...optional('agent', agent),
          }
        : {
            ...base,
            name: item.tool,
            kind: 'other',
            title: oneLine(
              item.prompt === null ? item.tool : `${item.tool}: ${item.prompt}`,
            ),
            input: json({
              receiverThreadIds: item.receiverThreadIds,
              prompt: item.prompt,
            }),
          };
    }
    case 'webSearch': {
      const action = item.action;
      const url =
        action?.type === 'openPage' || action?.type === 'findInPage'
          ? (action.url ?? undefined)
          : undefined;
      return {
        ...base,
        name: item.type,
        kind: 'web',
        title: oneLine(url ?? item.query),
        query: item.query,
        ...optional('url', url),
      };
    }
    case 'imageView':
      return {
        ...base,
        name: item.type,
        kind: 'read',
        title: oneLine(item.path),
        path: item.path,
      };
    case 'imageGeneration':
      return {
        ...base,
        name: item.type,
        kind: 'other',
        title: 'Generate an image',
        input: json({ revisedPrompt: item.revisedPrompt }),
      };
  }
};

const mcpOutput = (
  item: Extract<ToolItem, { readonly type: 'mcpToolCall' }>,
): string => {
  if (item.error !== null) return item.error.message;
  return (item.result?.content ?? [])
    .map((block) => {
      const { type, text } = (block ?? {}) as { type?: string; text?: string };
      return type === 'text' && text !== undefined
        ? text
        : JSON.stringify(block);
    })
    .join('\n');
};

const outcomeOf = (
  item: ToolItem,
): { readonly output: string; readonly error: boolean } => {
  switch (item.type) {
    case 'commandExecution':
      return {
        output:
          item.status === 'declined'
            ? 'Declined'
            : (item.aggregatedOutput ?? ''),
        error:
          item.status !== 'completed' ||
          (item.exitCode !== null && item.exitCode !== 0),
      };
    case 'fileChange':
      return {
        output: item.status === 'declined' ? 'Declined' : '',
        error: item.status !== 'completed',
      };
    case 'mcpToolCall':
      return { output: mcpOutput(item), error: item.status !== 'completed' };
    case 'dynamicToolCall':
      return {
        output: (item.contentItems ?? [])
          .flatMap((content) =>
            content.type === 'inputText' ? [content.text] : [],
          )
          .join('\n'),
        error: item.status !== 'completed' || item.success === false,
      };
    case 'collabAgentToolCall':
      return {
        output: Object.values(item.agentsStates)
          .flatMap((state) => (state?.message ? [state.message] : []))
          .join('\n'),
        error: item.status !== 'completed',
      };
    case 'imageGeneration':
      return {
        output: item.savedPath ?? '',
        error: item.failure !== null,
      };
    default:
      return { output: '', error: false };
  }
};

export const resultOf = (item: ToolItem, limit: number): Result => {
  const { output, error } = outcomeOf(item);
  const { text, truncated } = cut(output, limit);
  const agent =
    item.type === 'collabAgentToolCall' && item.tool === 'spawnAgent'
      ? item.receiverThreadIds[0]
      : undefined;
  return {
    type: 'result',
    call: item.id,
    output: text,
    truncated,
    error,
    ...optional('agent', agent),
    ...(item.type === 'fileChange' ? { files: filesOf(item) } : {}),
  };
};
