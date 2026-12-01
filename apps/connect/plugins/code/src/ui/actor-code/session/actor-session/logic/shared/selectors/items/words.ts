import type { ToolKind } from '@kestack/ai-toolkit/projection';
import type { Call, Step } from './items.ts';

export type CallState = 'running' | 'done' | 'failed' | 'stopped';

export const stateOf = (call: Call, running: boolean): CallState => {
  if (call.result === null) return running ? 'running' : 'stopped';
  return call.result.error ? 'failed' : 'done';
};

export type Line = {
  readonly verb: string;
  readonly target: string;
  readonly mono: boolean;
};

export const shortPath = (path: string, folder: string | null) =>
  folder !== null && path.startsWith(`${folder}/`)
    ? path.slice(folder.length + 1)
    : path;

const tense = (state: CallState, now: string, done: string) =>
  state === 'running' ? now : done;

export const lineOf = (
  call: Call,
  state: CallState,
  folder: string | null,
): Line => {
  const { tool } = call;
  const line = (now: string, done: string, target: string, mono = false) => ({
    verb: tense(state, now, done),
    target,
    mono,
  });
  switch (tool.kind) {
    case 'read':
      return line('Reading', 'Read', shortPath(tool.path, folder), true);
    case 'edit': {
      const [only] = tool.files;
      const writes = tool.files.every(({ op }) => op === 'write');
      const target =
        only !== undefined && tool.files.every(({ path }) => path === only.path)
          ? shortPath(only.path, folder)
          : `${tool.files.length} files`;
      return writes
        ? line('Writing', 'Wrote', target, only !== undefined)
        : line('Editing', 'Edited', target, only !== undefined);
    }
    case 'command':
      return line('Running', 'Ran', tool.command, true);
    case 'search':
      return line(
        'Searching for',
        'Searched for',
        tool.path === undefined
          ? tool.pattern
          : `${tool.pattern} in ${shortPath(tool.path, folder)}`,
        true,
      );
    case 'web':
      return tool.url === undefined
        ? line(
            'Searching the web for',
            'Searched the web for',
            tool.query ?? '',
          )
        : line('Reading', 'Read', tool.url);
    case 'agent':
      return line('A sub-agent is working on', 'A sub-agent did', tool.title);
    case 'todo':
      return line('Updating', 'Updated', 'the to-do list');
    case 'question':
      return line('Asking you', 'Asked you', tool.title);
    case 'mcp':
      return line('Using', 'Used', `${tool.server} · ${tool.tool}`);
    case 'other':
      return line('Using', 'Used', tool.name);
  }
};

const counted = (count: number, one: string, many: string) =>
  count === 1 ? `one ${one}` : `${count} ${many}`;

const listed = (parts: ReadonlyArray<string>) => {
  const shown =
    parts.length > 3
      ? [...parts.slice(0, 3), `${parts.length - 3} more`]
      : parts;
  return shown.length <= 1
    ? (shown[0] ?? '')
    : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
};

const callsOf = (steps: ReadonlyArray<Step>) =>
  steps.flatMap((step) => (step.kind === 'call' ? [step.call] : []));

export const tallyOf = (steps: ReadonlyArray<Step>): string => {
  const kinds = callsOf(steps).map(({ tool }) => tool.kind);
  const count = (...wanted: ReadonlyArray<ToolKind>) =>
    kinds.filter((kind) => wanted.includes(kind)).length;
  const searches = count('search');
  const asked = steps.filter((step) => step.kind === 'asked').length;
  const parts = [
    count('read') > 0 && `read ${counted(count('read'), 'file', 'files')}`,
    searches > 0 && `searched ${searches === 1 ? 'once' : `${searches} times`}`,
    count('agent') > 0 &&
      `asked ${counted(count('agent'), 'sub-agent', 'sub-agents')}`,
    count('edit') > 0 && `changed ${counted(count('edit'), 'file', 'files')}`,
    count('command') > 0 &&
      `ran ${counted(count('command'), 'command', 'commands')}`,
    count('web') > 0 && `read ${counted(count('web'), 'page', 'pages')}`,
    count('mcp', 'other') > 0 &&
      `used ${counted(count('mcp', 'other'), 'tool', 'tools')}`,
    count('todo') > 0 && 'updated its list',
    count('question') + asked > 0 && 'asked you',
  ].filter((part): part is string => typeof part === 'string');
  const said =
    parts.length > 0
      ? listed(parts)
      : steps.some((step) => step.kind === 'thought')
        ? 'thought it through'
        : 'worked';
  return said.charAt(0).toUpperCase() + said.slice(1);
};

export const nowOf = (
  steps: ReadonlyArray<Step>,
  folder: string | null,
): string => {
  const last = steps.at(-1);
  if (last?.kind === 'thought') return 'Thinking';
  if (last?.kind === 'asked') return 'Waiting for you';
  const call = callsOf(steps).findLast(({ result }) => result === null);
  if (call === undefined) return 'Working';
  const { verb, target } = lineOf(call, 'running', folder);
  return `${verb} ${target}`;
};

export const kindsOf = (
  steps: ReadonlyArray<Step>,
): ReadonlyArray<ToolKind> => [
  ...new Set(callsOf(steps).map(({ tool }) => tool.kind)),
];

export const failedOf = (steps: ReadonlyArray<Step>) =>
  callsOf(steps).filter(({ result }) => result?.error === true).length;

export const imagesOf = (steps: ReadonlyArray<Step>) =>
  callsOf(steps).flatMap(({ result }) => result?.images ?? []);
