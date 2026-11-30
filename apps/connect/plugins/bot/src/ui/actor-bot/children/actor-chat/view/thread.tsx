import { CheckIcon, XIcon } from 'lucide-react';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Message } from '../../../logic/shared/index.ts';
import { runsOf, textOf, type Tool } from '../logic/shared/index.ts';

type ThreadProps = {
  readonly messages: ReadonlyArray<Message>;
  readonly loading: boolean;
  readonly computerName: string;
  readonly lineOf: (tool: Tool) => string;
  readonly placeOf: (tool: Tool) => string | null;
};

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-6 py-4">
      <Skeleton className="ml-auto h-11 w-3/5 rounded-[18px]" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  );
}

function Writing() {
  return (
    <span role="status" className="flex h-6 items-center gap-1">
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

function ToolLine({
  tool,
  line,
  place,
}: {
  readonly tool: Tool;
  readonly line: string;
  readonly place: string | null;
}) {
  return (
    <li className="flex min-w-0 items-center gap-2 font-mono text-[12.5px] leading-5 text-muted-foreground">
      {tool.failed ? (
        <XIcon
          aria-label="Failed"
          className="size-3.5 shrink-0 text-failed-foreground"
        />
      ) : tool.output === null ? (
        <Spinner aria-label="Running" className="size-3.5 shrink-0" />
      ) : (
        <CheckIcon
          aria-label="Done"
          className="size-3.5 shrink-0 text-status-ready"
        />
      )}
      <span className="max-w-[60%] shrink-0 truncate">{line}</span>
      {place !== null && (
        <span className="ml-auto min-w-0 truncate font-sans text-caption">
          {place}
        </span>
      )}
    </li>
  );
}

function FromClaude({
  message,
  lineOf,
  placeOf,
}: {
  readonly message: Message;
  readonly lineOf: (tool: Tool) => string;
  readonly placeOf: (tool: Tool) => string | null;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {runsOf(message).map((run) =>
        run._tag === 'Text' ? (
          <p
            key={run.at}
            className="text-body text-pretty wrap-anywhere whitespace-pre-wrap"
          >
            {run.text}
          </p>
        ) : (
          <ul
            key={run.at}
            aria-label="Tools Claude used"
            className="flex flex-col gap-0.5"
          >
            {run.tools.map((tool) => (
              <ToolLine
                key={tool.id}
                tool={tool}
                line={lineOf(tool)}
                place={placeOf(tool)}
              />
            ))}
          </ul>
        ),
      )}
      {message.state === 'streaming' && <Writing />}
      {message.state === 'failed' && (
        <p className="text-caption text-failed-foreground">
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
  computerName,
  lineOf,
  placeOf,
}: ThreadProps) {
  if (loading && messages.length === 0)
    return (
      <div className="min-h-0 flex-1 overflow-hidden px-4">
        <div className="mx-auto w-full max-w-3xl">
          <Loading />
        </div>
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
      role="log"
      aria-label="Messages"
      className="flex min-h-0 min-w-0 flex-1 flex-col-reverse overflow-x-hidden overflow-y-auto overscroll-contain px-4"
    >
      <ol className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-4">
        {messages.map((message) => (
          <li key={message.id} className="flex min-w-0 flex-col">
            {message.role === 'user' ? (
              <div className="ml-auto max-w-[85%] rounded-[18px] rounded-br-md bg-muted px-4 py-2.5 text-body wrap-anywhere whitespace-pre-wrap">
                {textOf(message)}
              </div>
            ) : (
              <FromClaude message={message} lineOf={lineOf} placeOf={placeOf} />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
