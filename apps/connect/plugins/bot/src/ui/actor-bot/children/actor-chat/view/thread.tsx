import {
  Bubble,
  BubbleContent,
} from '@kestack/web-platform/ui-deprecated/components/bubble';
import {
  Message as Said,
  MessageContent,
} from '@kestack/web-platform/ui-deprecated/components/message';
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@kestack/web-platform/ui-deprecated/components/message-scroller';
import { Skeleton } from '@kestack/web-platform/ui-deprecated/components/skeleton';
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
    <div aria-hidden className="flex flex-col gap-6 py-4">
      <Skeleton className="ml-auto h-9 w-2/5 rounded-xl" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3.5 w-3/5" />
      </div>
      <Skeleton className="ml-auto h-9 w-1/3 rounded-xl" />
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
          className="size-1.5 rounded-full bg-muted-foreground/60 motion-safe:animate-pulse"
        />
      ))}
    </span>
  );
}

function FromUser({ message }: { message: Message }) {
  return (
    <Said align="end">
      <MessageContent>
        <Bubble variant="muted" align="end">
          <BubbleContent className="whitespace-pre-wrap">
            {message.parts
              .map((part) => (part._tag === 'Text' ? part.text : ''))
              .join('')}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Said>
  );
}

function FromClaude({
  message,
  lineOf,
}: {
  message: Message;
  lineOf: (tool: Tool) => string;
}) {
  return (
    <Said align="start">
      <MessageContent className="gap-2">
        {message.parts.map((part, at) =>
          part._tag === 'Text' ? (
            <p
              key={at}
              className="max-w-prose text-sm leading-relaxed text-pretty whitespace-pre-wrap"
            >
              {part.text}
            </p>
          ) : (
            <ToolLine key={part.id} tool={part} line={lineOf(part)} />
          ),
        )}
        {message.state === 'streaming' && <Writing />}
        {message.state === 'failed' && (
          <p className="text-xs text-destructive">
            This answer stopped on an error.
          </p>
        )}
        {message.state === 'cancelled' && (
          <p className="text-xs text-muted-foreground">Stopped.</p>
        )}
      </MessageContent>
    </Said>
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
          className="max-w-sm text-center text-sm text-destructive"
        >
          Couldn’t load this chat: {problem}
        </p>
      </div>
    );
  if (messages.length === 0)
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 p-6 text-center">
        <p className="text-sm font-medium">Ask Claude anything</p>
        <p className="max-w-xs text-sm text-balance text-muted-foreground">
          It works on {computerName}, and can use the MCPs this chat picked.
        </p>
      </div>
    );
  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      <MessageScroller className="min-h-0 flex-1">
        <MessageScrollerViewport aria-label="Messages">
          <MessageScrollerContent className="gap-6 py-4">
            {messages.map((message) => (
              <MessageScrollerItem key={message.id} messageId={message.id}>
                {message.role === 'user' ? (
                  <FromUser message={message} />
                ) : (
                  <FromClaude message={message} lineOf={lineOf} />
                )}
              </MessageScrollerItem>
            ))}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  );
}
