import type { ReactNode } from 'react';
import { FolderOpenIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { ModelPicker, PromptComposer } from '../../../view/shared/index.ts';
import {
  askingOf,
  choiceOf,
  enabledOf,
  isListingCards,
  isSending,
  placeOfProject,
  projectOf,
  type ProjectShape,
  reasonOf,
  skillsOf,
} from '../logic/shared/index.ts';
import { WhereLine, WherePicker } from './where/index.ts';

type BodyProps = ViewPropsOf<typeof ProjectShape> & {
  readonly harnesses: ReactNode;
};

const ROW =
  'mx-auto flex w-full max-w-3xl items-center gap-2 px-4 @3xl/page:px-8';

function Confirm(self: BodyProps) {
  const { send } = self;
  const asking = askingOf(self);
  const count = asking?.titles.length ?? 0;
  return (
    <Dialog
      open={asking !== null}
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'SwitchCancelled' });
      }}
    >
      <DialogContent>
        <DialogTitle>Switch the main folder to {asking?.branch}?</DialogTitle>
        <DialogDescription>
          {count === 1 ? 'An idle Session' : `${count} idle Sessions`} there
          will see {asking?.branch} when they go on: {asking?.titles.join(', ')}
          .
        </DialogDescription>
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Keep it as it is
          </DialogClose>
          <Button onClick={() => send({ _tag: 'SwitchConfirmed' })}>
            Switch
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function Dock(self: BodyProps) {
  const { model, send } = self;
  const choice = choiceOf(self);
  const sending = isSending(self);
  return (
    <>
      <div className={ROW}>
        <WhereLine {...self} />
      </div>
      {model.problem !== null && (
        <div className={ROW}>
          <p
            role="alert"
            className="min-w-0 flex-1 text-caption text-pretty text-failed-foreground"
          >
            {model.problem}
          </p>
          <Button
            variant="ghost"
            size="xs"
            flush="end"
            onClick={() => send({ _tag: 'ProblemDismissed' })}
            className="shrink-0"
          >
            Dismiss
          </Button>
        </div>
      )}
      <PromptComposer
        sendLabel="Start session"
        placeholder="What should it do?"
        autoFocus
        harness={choice?.harness ?? null}
        skills={skillsOf(self)}
        attachments={model.attachments}
        refused={model.refused}
        sending={sending}
        reason={reasonOf(self)}
        onSend={(text) => send({ _tag: 'SendAsked', text })}
        onAttached={(attachments, refused) =>
          send({ _tag: 'FilesAttached', attachments, refused })
        }
        onRemove={(index) => send({ _tag: 'AttachmentRemoved', index })}
        chip={
          choice !== null && (
            <ModelPicker
              cards={enabledOf(self)}
              choice={choice}
              disabled={sending}
              onChoice={(picked) =>
                send({ _tag: 'ChoicePicked', choice: picked })
              }
            />
          )
        }
      />
    </>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const project = projectOf(self);
  const place = placeOfProject(self);
  const title = project?.name ?? 'Project';
  const subtitle = project === null ? place : `${place} · ${project.path}`;

  if (isListingCards(self))
    return (
      <Page title={title} subtitle={subtitle}>
        <div aria-hidden className="flex flex-col gap-3 pt-6">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </Page>
    );

  if (model.cards === null)
    return (
      <Page title={title} subtitle={subtitle}>
        <div className="flex items-center gap-2 pt-4">
          <p
            role="alert"
            className="min-w-0 flex-1 text-body text-pretty text-destructive"
          >
            {model.unlisted}
          </p>
          <Button
            variant="secondary"
            onClick={() => send({ _tag: 'RetryAsked' })}
          >
            Try again
          </Button>
        </div>
      </Page>
    );

  if (self.harnesses !== null)
    return (
      <Page title={title} subtitle={subtitle}>
        <p className="pt-4 text-body text-pretty">
          Enable a harness on {place} to start a Session here.
        </p>
        {self.harnesses}
      </Page>
    );

  return (
    <Page
      title={title}
      subtitle={subtitle}
      scroll={false}
      dock={<Dock {...self} />}
    >
      <Empty className="flex-1">
        <EmptyIcon>
          <FolderOpenIcon aria-hidden />
        </EmptyIcon>
        <EmptyTitle>New session</EmptyTitle>
        <EmptyDescription>
          In {project?.name ?? 'this Project'}, on {place}.
        </EmptyDescription>
      </Empty>
      <WherePicker {...self} />
      <Confirm {...self} />
    </Page>
  );
}
