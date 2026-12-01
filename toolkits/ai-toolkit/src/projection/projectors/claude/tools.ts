import {
  field,
  isObject,
  json,
  num,
  oneLine,
  optional,
  type Item,
  type Todo,
  type Tool,
} from '../../shared/index.ts';

const TODO: Readonly<Record<string, Todo['status']>> = {
  pending: 'pending',
  in_progress: 'running',
  completed: 'done',
};

const listOf = (value: unknown, key: string): ReadonlyArray<unknown> => {
  const list = isObject(value) ? value[key] : undefined;
  return Array.isArray(list) ? list : [];
};

export const itemsOf = (input: unknown): ReadonlyArray<Item> =>
  listOf(input, 'questions').flatMap((question): ReadonlyArray<Item> => {
    const text = field(question, 'question');
    if (text === undefined) return [];
    const header = field(question, 'header');
    return [
      {
        id: text,
        ...(header === undefined ? {} : { header }),
        text,
        choices: listOf(question, 'options').flatMap((option) => {
          const label = field(option, 'label');
          if (label === undefined) return [];
          const description = field(option, 'description');
          return [
            {
              id: label,
              label,
              ...(description === undefined ? {} : { description }),
            },
          ];
        }),
        multiple: isObject(question) && question['multiSelect'] === true,
        other: true,
        secret: false,
      },
    ];
  });

export const questionTitle = (items: ReadonlyArray<Item>): string | undefined =>
  items.length === 1
    ? items[0]?.text
    : items.map((item) => item.header ?? item.text).join(', ') || undefined;

const limitOf = (value: unknown, key: string) => {
  const found = isObject(value) ? num(value[key]) : undefined;
  return (found === undefined ? {} : { [key]: found }) as {
    offset?: number;
    limit?: number;
  };
};

export const toolOf = (id: string, name: string, input: unknown): Tool => {
  const base = { type: 'tool' as const, id, name };
  const titled = (title: string | undefined) => oneLine(title ?? name);
  switch (name) {
    case 'Read': {
      const path = field(input, 'file_path') ?? '';
      return {
        ...base,
        kind: 'read',
        title: titled(path),
        path,
        ...limitOf(input, 'offset'),
        ...limitOf(input, 'limit'),
      };
    }
    case 'Write': {
      const path = field(input, 'file_path') ?? '';
      const after = isObject(input) ? input['content'] : undefined;
      return {
        ...base,
        kind: 'edit',
        title: titled(path),
        files: [
          {
            path,
            op: 'write',
            ...(typeof after === 'string' ? { after } : {}),
          },
        ],
      };
    }
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit': {
      const path =
        field(input, 'file_path') ?? field(input, 'notebook_path') ?? '';
      const edits = name === 'MultiEdit' ? listOf(input, 'edits') : [input];
      return {
        ...base,
        kind: 'edit',
        title: titled(path),
        files: edits.map((edit) => {
          const before = isObject(edit) ? edit['old_string'] : undefined;
          const after = isObject(edit)
            ? (edit['new_string'] ?? edit['new_source'])
            : undefined;
          return {
            path,
            op: 'edit' as const,
            ...(typeof before === 'string' ? { before } : {}),
            ...(typeof after === 'string' ? { after } : {}),
          };
        }),
      };
    }
    case 'Bash': {
      const command = field(input, 'command') ?? '';
      return {
        ...base,
        kind: 'command',
        title: titled(command),
        command,
        ...optional('description', field(input, 'description')),
      };
    }
    case 'Grep':
    case 'Glob': {
      const pattern = field(input, 'pattern') ?? '';
      const path = field(input, 'path');
      return {
        ...base,
        kind: 'search',
        title: titled(path === undefined ? pattern : `${pattern} in ${path}`),
        pattern,
        ...optional('path', path),
        ...optional('glob', field(input, 'glob')),
      };
    }
    case 'WebFetch':
    case 'WebSearch':
    case 'web_fetch':
    case 'web_search': {
      const url = field(input, 'url');
      const query = field(input, 'query') ?? field(input, 'prompt');
      return {
        ...base,
        kind: 'web',
        title: titled(url ?? query),
        ...optional('url', url),
        ...optional('query', query),
      };
    }
    case 'Task':
    case 'Agent': {
      const description = field(input, 'description');
      return {
        ...base,
        kind: 'agent',
        title: titled(description ?? field(input, 'subagent_type')),
        prompt: field(input, 'prompt') ?? '',
        agent: id,
        ...optional('description', description),
        ...optional('agentType', field(input, 'subagent_type')),
        ...optional('model', field(input, 'model')),
      };
    }
    case 'TodoWrite':
      return {
        ...base,
        kind: 'todo',
        title: 'Update todos',
        todos: listOf(input, 'todos').flatMap((todo) => {
          const text = field(todo, 'content');
          if (text === undefined) return [];
          return [
            { text, status: TODO[field(todo, 'status') ?? ''] ?? 'pending' },
          ];
        }),
      };
    case 'AskUserQuestion': {
      const items = itemsOf(input);
      return {
        ...base,
        kind: 'question',
        title: titled(questionTitle(items)),
        items,
      };
    }
    default: {
      if (name.startsWith('mcp__')) {
        const [, server = '', tool = ''] = name.split('__');
        return {
          ...base,
          kind: 'mcp',
          title: titled(`${server}: ${tool}`),
          server,
          tool,
          input: json(input),
        };
      }
      return {
        ...base,
        kind: 'other',
        title: titled(field(input, 'description')),
        input: json(input),
      };
    }
  }
};
