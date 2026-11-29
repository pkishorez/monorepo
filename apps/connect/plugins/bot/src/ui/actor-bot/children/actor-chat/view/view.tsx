import { ArrowLeftIcon, PencilIcon, XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { Skeleton } from '@kestack/web-platform/ui-deprecated/components/skeleton';
import { McpPicker } from '../../../view/shared/index.ts';
import { mcpKey } from '../../../logic/shared/index.ts';
import {
  chipOf,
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

const touch = 'touch-manipulation pointer-coarse:size-11';

function Back({ onBack }: { onBack: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Back to chats"
      onClick={onBack}
      className={`-ml-2 md:hidden ${touch}`}
    >
      <ArrowLeftIcon aria-hidden />
    </Button>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send, session } = self;
  const leave = () => send({ _tag: 'Left' });
  const edit = () => send({ _tag: 'EditOpened' });
  const running = isRunning(session);
  const picked = pickedOf(session);
  const problem = problemOf(self, session);
  if (isGone(session, self.sessionLoading))
    return (
      <section className="flex flex-col gap-3">
        <Back onBack={leave} />
        <p className="text-sm text-muted-foreground">
          {self.sessionProblem
            ? `Couldn’t open this chat: ${self.sessionProblem}`
            : `This chat isn’t on ${props.computerName} any more. Chats live in its memory, so they go when it restarts.`}
        </p>
      </section>
    );
  return (
    <section
      aria-label={titleOf(session)}
      className="flex h-full min-h-0 flex-col"
    >
      <header className="flex shrink-0 flex-col gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Back onBack={leave} />
          <div className="flex min-w-0 flex-1 flex-col">
            {self.sessionLoading !== false ? (
              <Skeleton className="h-5 w-40" />
            ) : (
              <h2 className="truncate text-base font-semibold">
                {titleOf(session)}
              </h2>
            )}
            <p className="truncate text-xs text-muted-foreground">
              on {props.computerName}
              <span className="md:hidden"> · {mcpCountOf(picked)}</span>
              <span aria-live="polite">
                {running ? ' · Claude is answering' : ''}
              </span>
            </p>
          </div>
          {!model.editing && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Change MCPs"
              onClick={edit}
              disabled={!isOpen(session)}
              className={`-mr-2 text-muted-foreground md:hidden ${touch}`}
            >
              <PencilIcon aria-hidden />
            </Button>
          )}
        </div>
        <div className="hidden flex-wrap items-center gap-1.5 md:flex">
          {picked.length === 0 ? (
            <span className="text-xs text-muted-foreground">No MCPs</span>
          ) : (
            picked.map((pick) => (
              <span
                key={mcpKey(pick)}
                className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
              >
                {chipOf(self, pick)}
              </span>
            ))
          )}
          {!model.editing && (
            <Button
              variant="ghost"
              size="xs"
              onClick={edit}
              disabled={!isOpen(session)}
              className="touch-manipulation text-muted-foreground pointer-coarse:h-11 pointer-coarse:px-3"
            >
              <PencilIcon aria-hidden /> Change MCPs
            </Button>
          )}
        </div>
      </header>
      {model.editing ? (
        <div className="min-h-0 flex-1 overflow-y-auto py-4">
          <h3 className="mb-3 px-3 text-sm font-medium">
            Which MCPs may this chat use?
          </h3>
          <McpPicker
            mcps={model.mcps}
            listed={model.listed}
            unlisted={model.unlisted}
            picked={picked}
            busy={model.saving}
            submit="Save MCPs"
            submitting="Saving…"
            onSubmit={(mcps) => send({ _tag: 'McpsPicked', mcps: [...mcps] })}
            onCancel={() => send({ _tag: 'EditClosed' })}
          />
        </div>
      ) : (
        <Thread
          messages={self.messages}
          loading={self.messagesLoading}
          problem={self.messagesProblem ?? null}
          computerName={props.computerName}
          lineOf={(tool) => toolLineOf(self, tool)}
        />
      )}
      {problem !== null && (
        <div
          role="alert"
          className="flex shrink-0 items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <p className="flex-1">{problem}</p>
          {model.problem !== null && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Dismiss"
              onClick={() => send({ _tag: 'ProblemDismissed' })}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive pointer-coarse:size-11"
            >
              <XIcon aria-hidden />
            </Button>
          )}
        </div>
      )}
      {!model.editing && (
        <Composer
          running={running}
          sending={isSending(self)}
          stopping={model.stopping}
          ready={isOpen(session)}
          delivered={model.delivered}
          onSend={(id, text) => send({ _tag: 'Sent', id, text })}
          onStop={() => send({ _tag: 'Stopped' })}
        />
      )}
    </section>
  );
}
