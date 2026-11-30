import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { Message, Tool } from '../logic/shared/index.ts';
import { ToolLine } from './tool-line.tsx';

type ThreadProps = {
  readonly messages: ReadonlyArray<Message> | undefined;
  readonly loading: boolean | undefined;
  readonly problem: string | null;
  readonly computerName: string;
  readonly lineOf: (tool: Tool) => string;
};

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-6 py-4">
      <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3.5 w-3/5" />
      </div>
      <Skeleton className="ml-auto h-10 w-1/3 rounded-2xl" />
    </div>
  );
}

function Writing() {
  return (
    <span role="status" className="flex h-5 items-center gap-1">
      <span className="sr-only">Claude is writing</span>
      {[0, 1, 2].map((each) => (
        <span
          key={each}
          aria-hidden
          style={{ animationDelay: `${each * 160}ms` }}
          className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-pulse"
        />
      ))}
    </span>
  );
}

function FromUser({ message }: { readonly message: Message }) {
  return (
    <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-body text-secondary-foreground wrap-anywhere whitespace-pre-wrap">
      {message.parts
        .map((part) => (part._tag === 'Text' ? part.text : ''))
        .join('')}
    </div>
  );
}

function FromClaude({
  message,
  lineOf,
}: {
  readonly message: Message;
  readonly lineOf: (tool: Tool) => string;
}) {
  return (
    <div className="flex max-w-prose min-w-0 flex-col gap-2">
      {message.parts.map((part, at) =>
        part._tag === 'Text' ? (
          <p
            key={at}
            className="text-body text-pretty wrap-anywhere whitespace-pre-wrap"
          >
            {part.text}
          </p>
        ) : (
          <ToolLine key={part.id} tool={part} line={lineOf(part)} />
        ),
      )}
      {message.state === 'streaming' && <Writing />}
      {message.state === 'failed' && (
        <p className="text-caption text-destructive">
          This answer stopped on an error.
        </p>
      )}
      {message.state === 'cancelled' && (
        <p className="text-caption text-muted-foreground">Stopped.</p>
      )}
    </div>
  );
}

export function Thread({
  messages,
  loading,
  problem,
  computerName,
  lineOf,
}: ThreadProps) {
  if (messages === undefined || (loading === true && messages.length === 0))
    return (
      <div className="min-h-0 flex-1 overflow-hidden">
        <Loading />
      </div>
    );
  if (problem !== null && messages.length === 0)
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-6">
        <p
          role="alert"
          className="max-w-sm text-center text-body text-destructive"
        >
          Couldn’t load this chat: {problem}
        </p>
      </div>
    );
  if (messages.length === 0)
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 p-6 text-center">
        <p className="text-label">Ask Claude anything</p>
        <p className="max-w-xs text-caption text-balance text-muted-foreground">
          It works on {computerName}, and can use the MCPs this chat picked.
        </p>
      </div>
    );
  return (
    <div
      role="region"
      aria-label="Messages"
      className="flex min-h-0 min-w-0 flex-1 flex-col-reverse overflow-x-hidden overflow-y-auto overscroll-contain"
    >
      <ol className="flex flex-col gap-6 py-4">
        {messages.map((message) => (
          <li key={message.id} className="flex min-w-0 flex-col">
            {message.role === 'user' ? (
              <FromUser message={message} />
            ) : (
              <FromClaude message={message} lineOf={lineOf} />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
