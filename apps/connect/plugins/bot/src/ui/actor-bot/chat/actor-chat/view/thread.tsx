import { useEffect, useState } from 'react';
import {
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  GlobeIcon,
  WrenchIcon,
  XIcon,
} from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { MarkdownViewer } from '@kestack/web-platform/ui-deprecated/viewers/markdown-viewer';
import type { Message } from '../../../logic/shared/index.ts';
import {
  answerOf,
  runsOf,
  textOf,
  toolsSummaryOf,
  type Tool,
} from '../logic/shared/index.ts';

type ThreadProps = {
  readonly messages: ReadonlyArray<Message>;
  readonly loading: boolean;
  readonly computerName: string;
  readonly lineOf: (tool: Tool) => string;
  readonly placeOf: (tool: Tool) => string | null;
};

type ToolsProps = {
  readonly tools: ReadonlyArray<Tool>;
  readonly lineOf: (tool: Tool) => string;
  readonly placeOf: (tool: Tool) => string | null;
};

const MEASURE = 'max-w-[44rem]';

const FRAME =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/screen:px-8';

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-5 py-4">
      <Skeleton className="ml-auto h-12 w-3/5 rounded-[2rem]" />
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
    <li className="flex min-w-0 items-center gap-2 text-caption text-muted-foreground">
      {tool.failed ? (
        <XIcon
          aria-label="Failed"
          className="size-4 shrink-0 text-failed-foreground"
        />
      ) : tool.output === null ? (
        <Spinner label="Running" className="shrink-0" />
      ) : (
        <CheckIcon aria-label="Done" className="size-4 shrink-0" />
      )}
      <span
        title={line}
        className={
          place === null ? 'min-w-0 truncate' : 'max-w-[60%] shrink-0 truncate'
        }
      >
        {line}
      </span>
      {place !== null && (
        <span className="ml-auto min-w-0 truncate ps-2">{place}</span>
      )}
    </li>
  );
}

function ToolsSummary({ tools }: { readonly tools: ReadonlyArray<Tool> }) {
  const summary = toolsSummaryOf(tools);
  const Kind = summary.web ? GlobeIcon : WrenchIcon;
  return (
    <>
      {summary.step === 'running' ? (
        <Spinner label="Running" className="shrink-0" />
      ) : (
        <Kind aria-hidden className="size-4 shrink-0" />
      )}
      <span title={summary.line} className="min-w-0 truncate">
        {summary.line}
      </span>
      {summary.step === 'failed' && (
        <span className="shrink-0 text-failed-foreground">
          {summary.failed === null ? (
            <XIcon aria-label="Failed" className="size-4" />
          ) : (
            <>
              <span aria-hidden>· </span>
              {summary.failed}
            </>
          )}
        </span>
      )}
    </>
  );
}

const SUMMARY_CLASS =
  'flex min-h-7 max-w-full items-center gap-1.5 text-caption text-muted-foreground';

function Tools({ tools, lineOf, placeOf }: ToolsProps) {
  const [only] = tools;
  if (only !== undefined && tools.length === 1) {
    const place = placeOf(only);
    return (
      <div aria-label="Tools Claude used" className={SUMMARY_CLASS}>
        <ToolsSummary tools={tools} />
        {place !== null && (
          <span className="ml-auto min-w-0 shrink-0 truncate ps-2">
            {place}
          </span>
        )}
      </div>
    );
  }
  return (
    <details aria-label="Tools Claude used" className="group/tools">
      <summary
        className={`${SUMMARY_CLASS} focus-ring relative w-fit cursor-pointer list-none rounded-md transition-[color] duration-150 ease-out select-none hover:text-foreground motion-reduce:transition-none pointer-coarse:after:absolute pointer-coarse:after:-inset-y-2 pointer-coarse:after:inset-x-0 pointer-coarse:after:content-[''] [&::-webkit-details-marker]:hidden`}
      >
        <ToolsSummary tools={tools} />
        <ChevronRightIcon
          aria-hidden
          className="size-4 shrink-0 transition-transform duration-150 ease-out group-open/tools:rotate-90 motion-reduce:transition-none"
        />
      </summary>
      <ul className="flex flex-col gap-1 pt-1 pb-1 ps-5">
        {tools.map((tool) => (
          <ToolLine
            key={tool.id}
            tool={tool}
            line={lineOf(tool)}
            place={placeOf(tool)}
          />
        ))}
      </ul>
    </details>
  );
}

function CopyAnswer({ text }: { readonly text: string }) {
  const [told, setTold] = useState<'copied' | 'refused' | null>(null);
  useEffect(() => {
    if (told === null) return;
    const timer = setTimeout(() => setTold(null), 1500);
    return () => clearTimeout(timer);
  }, [told]);
  const label = told === 'refused' ? 'Couldn’t copy' : 'Copy the answer';
  return (
    <Button
      variant="quiet"
      size="icon-sm"
      flush="start"
      aria-label={told === 'copied' ? 'Copied' : label}
      title={label}
      onClick={() => {
        void (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
          () => setTold('copied'),
          () => setTold('refused'),
        );
      }}
    >
      {told === 'copied' && <CheckIcon aria-hidden />}
      {told === 'refused' && <XIcon aria-hidden />}
      {told === null && <CopyIcon aria-hidden />}
    </Button>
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
    <div className={`flex min-w-0 flex-col gap-3 ${MEASURE}`}>
      {runsOf(message).map((run) =>
        run._tag === 'Text' ? (
          <MarkdownViewer key={run.at} className="wrap-anywhere">
            {run.text}
          </MarkdownViewer>
        ) : (
          <Tools
            key={run.at}
            tools={run.tools}
            lineOf={lineOf}
            placeOf={placeOf}
          />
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
      {message.state === 'done' && answerOf(message) !== '' && (
        <div className="flex">
          <CopyAnswer text={answerOf(message)} />
        </div>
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
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className={FRAME}>
          <Loading />
        </div>
      </div>
    );
  if (messages.length === 0)
    return (
      <Empty className="min-h-0 flex-1">
        <EmptyTitle>Ask Claude anything</EmptyTitle>
        <EmptyDescription className="max-w-[30ch]">
          It works on {computerName}, and can use the tools this chat picked.
        </EmptyDescription>
      </Empty>
    );
  return (
    <div
      role="log"
      aria-label="Messages"
      className="flex min-h-0 min-w-0 flex-1 flex-col-reverse overflow-x-hidden overflow-y-auto overscroll-contain"
    >
      <ol className={`${FRAME} flex flex-col pt-4 pb-8`}>
        {messages.map((message) => (
          <li
            key={message.id}
            className={`flex min-w-0 flex-col first:mt-0 ${message.role === 'user' ? 'mt-14 sm:mt-20' : 'mt-10 sm:mt-14'}`}
          >
            {message.role === 'user' ? (
              <div className="ml-auto max-w-[min(80%,36rem)] rounded-[2rem] bg-foreground/7 px-5 py-3 text-body text-pretty wrap-anywhere whitespace-pre-wrap sm:px-7 sm:py-5">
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
