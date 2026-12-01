import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  canFork,
  contextOf,
  isGone,
  isRunning,
  questionOf,
  reasonOf,
  sessionOf,
  type SessionShape,
  subtitleOf,
  titleOfSession,
} from '../logic/shared/index.ts';
import { Dock } from './dock/dock.tsx';
import { SessionTranscript } from './transcript/transcript.tsx';

type BodyProps = ViewPropsOf<typeof SessionShape>;

const FRAME =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

function Opening() {
  return (
    <div aria-busy className="min-h-0 flex-1 overflow-hidden">
      <div className={`${FRAME} flex flex-col gap-5 py-4`}>
        <Skeleton className="ml-auto h-12 w-3/5 rounded-[2rem]" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const session = sessionOf(self);
  const messages = model.window?.messages ?? [];
  const running = isRunning(session);
  return (
    <Page
      title={titleOfSession(self)}
      subtitle={subtitleOf(self)}
      scroll={false}
      dock={
        <Dock
          send={send}
          session={session}
          cards={model.cards}
          skills={model.skills}
          choice={model.choice}
          attachments={model.attachments}
          refused={model.refused}
          sending={model.sending}
          stopping={model.stopping}
          aside={model.aside}
          answering={model.answering !== null}
          problem={model.problem}
          unpaged={model.unpaged}
          reason={reasonOf(self)}
          question={questionOf(messages, model.requests)}
          context={contextOf(messages)}
        />
      }
    >
      {model.window !== null ? (
        <SessionTranscript
          sessionKey={`${model.key}/${model.session}`}
          messages={model.window.messages}
          whole={model.whole}
          hasOlder={model.window.older !== null}
          paging={model.paging}
          pinned={model.pinned}
          send={send}
          running={running}
          folder={session?.folder ?? null}
          harness={session?.harness ?? null}
          forks={canFork(session)}
          forking={model.forking}
          reading={model.reading}
        />
      ) : model.unopened !== null ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6">
          <p className="max-w-xs text-center text-body text-balance text-muted-foreground">
            {isGone(self)
              ? 'This Session is gone from its Computer.'
              : model.unopened}
          </p>
          <Button
            variant="secondary"
            onClick={() => send({ _tag: 'RetryAsked' })}
          >
            Try again
          </Button>
        </div>
      ) : (
        <Opening />
      )}
    </Page>
  );
}
