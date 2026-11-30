import { ChevronLeftIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { McpPicker } from '../../../view/shared/index.ts';
import {
  isGone,
  isOpen,
  isRunning,
  isSending,
  mcpCountOf,
  pickedOf,
  problemOf,
  titleOf,
  toolLineOf,
} from '../logic/shared/index.ts';
import type { ChatShape, Message, Session } from '../logic/shared/index.ts';
import { Composer } from './composer.tsx';
import { Thread } from './thread.tsx';

type BodyProps = ViewPropsOf<typeof ChatShape> & {
  readonly messages: ReadonlyArray<Message> | undefined;
  readonly messagesLoading: boolean | undefined;
  readonly messagesProblem: string | null | undefined;
  readonly session: Session | null | undefined;
  readonly sessionLoading: boolean | undefined;
  readonly sessionProblem: string | null | undefined;
};

function Back({ onBack }: { readonly onBack: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Back to chats"
      onClick={onBack}
      className="-ml-2 md:hidden"
    >
      <ChevronLeftIcon aria-hidden className="size-5" />
    </Button>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send, session } = self;
  const leave = () => send({ _tag: 'Left' });
  const running = isRunning(session);
  const picked = pickedOf(session);
  const problem = problemOf(self, session);
  if (isGone(session, self.sessionLoading))
    return (
      <section className="flex flex-col gap-3 pt-2">
        <Back onBack={leave} />
        <p className="text-body text-muted-foreground">
          {self.sessionProblem
            ? `Couldn’t open this chat: ${self.sessionProblem}`
            : `This chat isn’t on ${props.computerName} any more. Chats live in its memory, so they go when it restarts.`}
        </p>
      </section>
    );
  return (
    <section
      aria-label={titleOf(session)}
      className="flex h-full min-h-0 min-w-0 flex-col"
    >
      <header className="flex min-h-14 shrink-0 items-center gap-1 border-b border-border">
        <Back onBack={leave} />
        <div className="flex min-w-0 flex-1 flex-col">
          {self.sessionLoading !== false ? (
            <Skeleton className="h-5 w-40" />
          ) : (
            <h2 className="truncate text-label">{titleOf(session)}</h2>
          )}
          <p className="truncate text-caption text-muted-foreground">
            {props.computerName} · {mcpCountOf(picked)}
            <span aria-live="polite">{running ? ' · answering' : ''}</span>
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Change MCPs"
          onClick={() => send({ _tag: 'EditOpened' })}
          disabled={!isOpen(session)}
          className="-mr-2 text-muted-foreground"
        >
          <SlidersHorizontalIcon aria-hidden />
        </Button>
      </header>
      <Thread
        messages={self.messages}
        loading={self.messagesLoading}
        problem={self.messagesProblem ?? null}
        computerName={props.computerName}
        lineOf={(tool) => toolLineOf(self, tool)}
      />
      {problem !== null && (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-2 rounded-lg bg-muted py-1 pr-1 pl-3 text-body text-destructive"
        >
          <p className="min-w-0 flex-1 wrap-anywhere">{problem}</p>
          {model.problem !== null && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Dismiss"
              onClick={() => send({ _tag: 'ProblemDismissed' })}
            >
              <XIcon aria-hidden />
            </Button>
          )}
        </div>
      )}
      <Composer
        running={running}
        sending={isSending(self)}
        stopping={model.stopping}
        ready={isOpen(session)}
        delivered={model.delivered}
        onSend={(id, text) => send({ _tag: 'Sent', id, text })}
        onStop={() => send({ _tag: 'Stopped' })}
      />
      <Dialog
        phone="drawer"
        open={model.editing}
        onOpenChange={(open) => {
          if (!open) send({ _tag: 'EditClosed' });
        }}
      >
        <DialogContent>
          <DialogTitle>Change MCPs</DialogTitle>
          <DialogDescription>
            Claude can use their tools in this chat.
          </DialogDescription>
          <div className="flex flex-col gap-4 pt-2">
            {model.problem !== null && (
              <p
                role="alert"
                className="text-body wrap-anywhere text-destructive"
              >
                {model.problem}
              </p>
            )}
            <McpPicker
              mcps={model.mcps}
              listed={model.listed}
              unlisted={model.unlisted}
              picked={picked}
              busy={model.saving}
              ready
              submit={model.saving ? 'Saving…' : 'Save MCPs'}
              onSubmit={(mcps) => send({ _tag: 'McpsPicked', mcps: [...mcps] })}
              onCancel={() => send({ _tag: 'EditClosed' })}
            />
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
