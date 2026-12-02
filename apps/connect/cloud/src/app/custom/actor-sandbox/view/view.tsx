import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { RotateCwIcon } from 'lucide-react';
import { SANDBOX } from '@kestack/connect/plugin/custom';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  computerNameOf,
  type SandboxShape,
  type Screen,
  screenOf,
  titleOf,
} from '../logic/shared/index.ts';

type Self = ViewPropsOf<typeof SandboxShape>;

const TONES = {
  info: 'border-border bg-background text-foreground',
  success: 'border-border bg-background text-foreground',
  error: 'border-failed-border bg-failed-surface text-failed-foreground',
} as const;

export function Body(self: Self) {
  const { model, send } = self;
  const screen = screenOf(self);
  return (
    <Page
      title={titleOf(self)}
      subtitle={computerNameOf(self)}
      scroll={false}
      contentClassName="relative flex-1 p-0"
      end={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Reload this plugin"
          onClick={() => send({ _tag: 'Reloaded' })}
        >
          <RotateCwIcon aria-hidden />
        </Button>
      }
    >
      {screen._tag === 'Shown' ? (
        <iframe
          key={screen.token}
          title={titleOf(self)}
          sandbox={SANDBOX}
          srcDoc={screen.document}
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full border-0 bg-background"
        />
      ) : (
        <Waiting screen={screen} onReload={() => send({ _tag: 'Reloaded' })} />
      )}
      <Dialog
        open={model.question !== null}
        onOpenChange={(open) => {
          if (!open && model.question !== null)
            send({ _tag: 'Answered', id: model.question.id, yes: false });
        }}
      >
        {model.question !== null && (
          <DialogContent>
            <DialogTitle>{model.question.title}</DialogTitle>
            <DialogDescription>{model.question.body}</DialogDescription>
            <DialogActions>
              <Button
                variant="secondary"
                onClick={() =>
                  send({
                    _tag: 'Answered',
                    id: model.question!.id,
                    yes: false,
                  })
                }
              >
                Cancel
              </Button>
              <Button
                variant={model.question.destructive ? 'destructive' : 'primary'}
                onClick={() =>
                  send({
                    _tag: 'Answered',
                    id: model.question!.id,
                    yes: true,
                  })
                }
              >
                {model.question.confirm}
              </Button>
            </DialogActions>
          </DialogContent>
        )}
      </Dialog>
      {model.notes.length > 0 && (
        <ol
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex flex-col items-center gap-2 px-4"
        >
          {model.notes.map((note) => (
            <li
              key={note.id}
              className={cn(
                'pointer-events-auto flex max-w-sm items-center gap-3 rounded-lg border px-4 py-3 text-body shadow-md',
                TONES[note.tone],
              )}
            >
              <span>{note.text}</span>
              <Button
                variant="quiet"
                size="xs"
                onClick={() => send({ _tag: 'NoteGone', id: note.id })}
              >
                Dismiss
              </Button>
            </li>
          ))}
        </ol>
      )}
    </Page>
  );
}

function Waiting({
  screen,
  onReload,
}: {
  readonly screen: Exclude<Screen, { readonly _tag: 'Shown' }>;
  readonly onReload: () => void;
}) {
  switch (screen._tag) {
    case 'Loading':
      return (
        <div className="grid h-full place-items-center">
          <Spinner />
        </div>
      );
    case 'Starting':
      return (
        <Said>
          <Spinner />
          <span>{screen.line ?? 'Starting on its Computer…'}</span>
        </Said>
      );
    case 'Away':
      return (
        <Said>
          {screen.computer} can’t be reached now. This plugin opens again once
          it’s back.
        </Said>
      );
    case 'Missing':
      return (
        <Said>
          This Computer has no such custom plugin any more. It may have been
          removed from its custom folder.
        </Said>
      );
    case 'Failed':
      return (
        <Said>
          <span className="text-failed-foreground">{screen.why}</span>
          <Button variant="secondary" onClick={onReload}>
            Try again
          </Button>
        </Said>
      );
  }
}

function Said({ children }: { readonly children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-body text-muted-foreground">
      {children}
    </div>
  );
}
