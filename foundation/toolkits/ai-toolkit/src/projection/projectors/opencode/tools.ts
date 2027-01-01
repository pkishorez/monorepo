import {
  cut,
  isObject,
  json,
  num,
  oneLine,
  optional,
  str,
  type FileEdit,
  type Part,
  type Result,
  type Tool,
} from '../../shared/index.ts';

type Input = { readonly [key: string]: unknown };

const fileOf = (path: string, input: Input): FileEdit => {
  const before = str(input['oldString']);
  const after = str(input['newString']) ?? str(input['content']);
  const patch = str(input['patch']);
  return {
    path,
    op: before === undefined && patch === undefined ? 'write' : 'edit',
    ...optional('before', before),
    ...optional('after', after),
    ...optional('patch', patch),
  };
};

const SERVED = /^mcp-[0-9a-f]{8}-([^_]+)_(.+)$/;

export const namedOf = (call: string, name: string): Part => {
  const [, server, tool] = SERVED.exec(name) ?? [];
  return {
    type: 'named',
    call,
    name,
    ...(server === undefined || tool === undefined ? {} : { server, tool }),
  };
};

const EDITS = ['oldString', 'newString', 'content', 'patch'];

export const toolOf = (id: string, value: unknown): Tool => {
  const input: Input = isObject(value) ? value : {};
  const base = { type: 'tool' as const, id };
  const command = str(input['command']);
  if (command !== undefined)
    return {
      ...base,
      name: 'shell',
      kind: 'command',
      title: oneLine(command),
      command,
      ...optional('cwd', str(input['workdir'])),
      ...optional('description', str(input['description'])),
    };
  const path = str(input['filePath']) ?? str(input['path']);
  const pattern = str(input['pattern']);
  if (pattern !== undefined)
    return {
      ...base,
      name: 'search',
      kind: 'search',
      title: oneLine(pattern),
      pattern,
      ...optional('path', path),
      ...optional('glob', str(input['include'])),
    };
  if (path !== undefined && EDITS.some((key) => key in input))
    return {
      ...base,
      name: 'edit',
      kind: 'edit',
      title: oneLine(path),
      files: [fileOf(path, input)],
    };
  if (path !== undefined) {
    const offset = num(input['offset']);
    const limit = num(input['limit']);
    return {
      ...base,
      name: 'read',
      kind: 'read',
      title: oneLine(path),
      path,
      ...(offset === undefined ? {} : { offset }),
      ...(limit === undefined ? {} : { limit }),
    };
  }
  const url = str(input['url']);
  const query = str(input['query']);
  if (url !== undefined || query !== undefined)
    return {
      ...base,
      name: url === undefined ? 'websearch' : 'webfetch',
      kind: 'web',
      title: oneLine(url ?? query ?? ''),
      ...optional('url', url),
      ...optional('query', query),
    };
  const prompt = str(input['prompt']);
  if (prompt !== undefined)
    return {
      ...base,
      name: 'subagent',
      kind: 'agent',
      title: oneLine(str(input['description']) ?? prompt),
      prompt,
      ...optional('description', str(input['description'])),
      ...optional(
        'agentType',
        str(input['subagent_type']) ?? str(input['agent']),
      ),
    };
  const code = str(input['code']);
  return {
    ...base,
    name: code === undefined ? 'tool' : 'execute',
    kind: 'other',
    title: oneLine(code ?? 'Tool'),
    input: json(value),
  };
};

const textOf = (content: unknown): string =>
  Array.isArray(content)
    ? content
        .map((item) =>
          isObject(item) && item['type'] === 'text'
            ? (str(item['text']) ?? '')
            : JSON.stringify(item),
        )
        .join('\n')
    : '';

export const resultOf = (
  id: string,
  content: unknown,
  error: string | undefined,
  limit: number,
): Result => {
  const output = [error, textOf(content)]
    .filter((one) => one !== undefined && one !== '')
    .join('\n');
  const { text, truncated } = cut(output, limit);
  return {
    type: 'result',
    call: id,
    output: text,
    truncated,
    error: error !== undefined,
  };
};
