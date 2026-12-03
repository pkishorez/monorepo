import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  EllipsisIcon,
  RotateCwIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
} from 'lucide-react';
import { SANDBOX } from '@kestack/connect-plugin/sandbox-api';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  computerNameOf,
  isLocal,
  type PluginHostShape,
  screenOf,
  titleOf,
  trustedOf,
} from '../logic/shared/index.ts';
import { DrawnPage } from './drawn.tsx';
import { Waiting } from './waiting.tsx';

type Self = ViewPropsOf<typeof PluginHostShape>;

const TONES = {
  info: 'border-border bg-background text-foreground',
  success: 'border-border bg-background text-foreground',
  error: 'border-failed-border bg-failed-surface text-failed-foreground',
} as const;

export function Body(self: Self) {
  const { send } = self;
  const screen = screenOf(self);
  const title = titleOf(self);
  const onReload = () => send({ _tag: 'Reloaded' });
  const onTrust = () => send({ _tag: 'TrustAsked' });
  const content =
    screen._tag === 'Drawn' ? (
      <DrawnPage
        mounted={screen.mounted}
        failed={(why) => (
          <Waiting
            screen={{ _tag: 'Failed', why }}
            onReload={onReload}
            onTrust={onTrust}
          />
        )}
      />
    ) : screen._tag === 'Sandboxed' ? (
      <iframe
        key={screen.token}
        title={title}
        sandbox={SANDBOX}
        srcDoc={screen.document}
        referrerPolicy="no-referrer"
        className="absolute inset-0 size-full border-0 bg-background"
      />
    ) : (
      <Waiting screen={screen} onReload={onReload} onTrust={onTrust} />
    );
  return (
    <>
      {isLocal(self) ? (
        <Page
          title={title}
          subtitle={computerNameOf(self)}
          scroll={false}
          contentClassName="relative flex flex-1 flex-col p-0"
          end={<LocalMenu {...self} />}
        >
          {screen._tag === 'Drawn' ? (
            <div className="absolute inset-0 overflow-auto">{content}</div>
          ) : (
            content
          )}
        </Page>
      ) : screen._tag === 'Drawn' ? (
        content
      ) : (
        <Page
          title={title}
          scroll={false}
          contentClassName="flex flex-1 flex-col"
        >
          {content}
        </Page>
      )}
      <Asked {...self} />
      <TrustQuestion {...self} />
      <Notes {...self} />
    </>
  );
}

function LocalMenu(self: Self) {
  const { send } = self;
  const trusted = trustedOf(self);
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`More for ${titleOf(self)}`}
          />
        }
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onClick={() => send({ _tag: 'Reloaded' })}>
          <RotateCwIcon aria-hidden /> Reload
        </MenuItem>
        {trusted ? (
          <MenuItem onClick={() => send({ _tag: 'TrustDropped' })}>
            <ShieldOffIcon aria-hidden /> Stop trusting
          </MenuItem>
        ) : (
          <MenuItem onClick={() => send({ _tag: 'TrustAsked' })}>
            <ShieldCheckIcon aria-hidden /> Trust this plugin…
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  );
}

function TrustQuestion(self: Self) {
  const { model, send } = self;
  const computer = computerNameOf(self) ?? 'this Computer';
  return (
    <Dialog
      open={model.asking}
      onOpenChange={(open) => {
        if (!open && model.asking) send({ _tag: 'TrustAnswered', yes: false });
      }}
    >
      {model.asking && (
        <DialogContent>
          <DialogTitle>
            Trust {titleOf(self)} on {computer}?
          </DialogTitle>
          <DialogDescription>
            A trusted plugin runs inside Connect itself, not in a sandbox: it
            can reach everything Connect can, your other Computers included.
            Trust only a plugin you made or know. Every device you sign in on
            follows this choice.
          </DialogDescription>
          <DialogActions>
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'TrustAnswered', yes: false })}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => send({ _tag: 'TrustAnswered', yes: true })}
            >
              Trust
            </Button>
          </DialogActions>
        </DialogContent>
      )}
    </Dialog>
  );
}

function Asked({ model, send }: Self) {
  const question = model.question;
  return (
    <Dialog
      open={question !== null}
      onOpenChange={(open) => {
        if (!open && question !== null)
          send({ _tag: 'Answered', id: question.id, yes: false });
      }}
    >
      {question !== null && (
        <DialogContent>
          <DialogTitle>{question.title}</DialogTitle>
          <DialogDescription>{question.body}</DialogDescription>
          <DialogActions>
            <Button
              variant="secondary"
              onClick={() =>
                send({ _tag: 'Answered', id: question.id, yes: false })
              }
            >
              Cancel
            </Button>
            <Button
              variant={question.destructive ? 'destructive' : 'primary'}
              onClick={() =>
                send({ _tag: 'Answered', id: question.id, yes: true })
              }
            >
              {question.confirm}
            </Button>
          </DialogActions>
        </DialogContent>
      )}
    </Dialog>
  );
}

function Notes({ model, send }: Self) {
  if (model.notes.length === 0) return null;
  return (
    <ol
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4"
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
  );
}
