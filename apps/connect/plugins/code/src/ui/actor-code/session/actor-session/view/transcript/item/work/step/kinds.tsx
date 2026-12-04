import { useMemo } from 'react';
import { ArrowUpRightIcon, CheckIcon, CircleIcon } from 'lucide-react';
import type { FileEdit, Todo } from '@kestack/ai-toolkit/projection';
import {
  Code,
  countOf,
  Diff,
  diffLines,
  hunksOf,
  parsePatch,
} from '@kestack/web-platform/ui/blocks/code';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { type Call, shortPath } from '../../../../../logic/shared/index.ts';
import { useDrawn } from '../../../drawn.ts';
import { Block, Labelled, Output } from './output/output.tsx';

const hunksOfEdit = (file: FileEdit) =>
  file.patch !== undefined
    ? parsePatch(file.patch)
    : hunksOf(diffLines(file.before ?? '', file.after ?? ''));

export const useLines = (call: Call) =>
  useMemo(() => {
    const { tool } = call;
    if (tool.kind !== 'edit') return null;
    return tool.files.reduce(
      (sum, file) => {
        const { added, removed } = countOf(hunksOfEdit(file));
        return { added: sum.added + added, removed: sum.removed + removed };
      },
      { added: 0, removed: 0 },
    );
  }, [call]);

const fileOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

const json = (value: unknown) => JSON.stringify(value, null, 2) ?? '';

function FileView({
  file,
  folder,
}: {
  readonly file: FileEdit;
  readonly folder: string | null;
}) {
  const path = shortPath(file.path, folder);
  const language = fileOf(file.path);
  if (file.op === 'delete')
    return <p className="text-caption text-muted-foreground">Deleted {path}</p>;
  if (file.op === 'move')
    return (
      <p className="text-caption text-muted-foreground">
        Moved {path} to {shortPath(file.to ?? '', folder)}
      </p>
    );
  if (file.patch !== undefined)
    return (
      <Labelled label={path}>
        <Diff patch={file.patch} language={language} />
      </Labelled>
    );
  if (file.before === undefined)
    return (
      <Labelled label={path}>
        <Code language={language} className="max-h-96 overflow-auto">
          {file.after ?? ''}
        </Code>
      </Labelled>
    );
  return (
    <Labelled label={path}>
      <Diff before={file.before} after={file.after ?? ''} language={language} />
    </Labelled>
  );
}

export function Todos({ todos }: { readonly todos: ReadonlyArray<Todo> }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {todos.map((todo, at) => (
        <li key={at} className="flex items-start gap-2 text-body">
          <span className="mt-1 flex size-4 shrink-0 items-center justify-center text-muted-foreground">
            {todo.status === 'done' ? (
              <CheckIcon aria-label="Done" className="size-3.5" />
            ) : todo.status === 'running' ? (
              <Spinner label="Under way" />
            ) : (
              <CircleIcon aria-label="To do" className="size-3" />
            )}
          </span>
          <span
            className={
              todo.status === 'done'
                ? 'text-muted-foreground line-through decoration-border'
                : undefined
            }
          >
            {todo.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Detail({ call }: { readonly call: Call }) {
  const { folder } = useDrawn();
  const { tool } = call;
  switch (tool.kind) {
    case 'read':
      return <Output call={call} language={fileOf(tool.path)} />;
    case 'edit':
      return (
        <>
          {tool.files.map((file, at) => (
            <FileView key={at} file={file} folder={folder} />
          ))}
          {call.result?.error === true && <Output call={call} />}
        </>
      );
    case 'command':
      return (
        <>
          <Block>
            <span className="text-muted-foreground select-none">$ </span>
            {tool.command}
          </Block>
          <Output call={call} terminal />
        </>
      );
    case 'search':
      return <Output call={call} label="What it found" />;
    case 'web':
      return (
        <>
          {tool.url !== undefined && /^https?:\/\//.test(tool.url) && (
            <a
              href={tool.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex max-w-full items-center gap-1 self-start text-caption text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
            >
              <span className="truncate">{tool.url}</span>
              <ArrowUpRightIcon aria-hidden className="size-3 shrink-0" />
            </a>
          )}
          <Output call={call} label="What came back" />
        </>
      );
    case 'todo':
      return <Todos todos={tool.todos} />;
    case 'question':
      return (
        <>
          <ul className="flex flex-col gap-1 text-body">
            {tool.items.map((item) => (
              <li key={item.id}>{item.text}</li>
            ))}
          </ul>
          <Output call={call} label="What you answered" />
        </>
      );
    case 'mcp':
    case 'other':
      return (
        <>
          <Labelled
            label={
              tool.kind === 'mcp' ? `${tool.server} · ${tool.tool}` : tool.name
            }
          >
            <Code language="json" className="max-h-60 overflow-auto">
              {json(tool.input)}
            </Code>
          </Labelled>
          <Output call={call} label="What it answered" />
        </>
      );
    case 'agent':
      return <Output call={call} />;
  }
}
