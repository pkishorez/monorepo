import { ChevronLeftIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { ShownSession } from '../logic/shared/index.ts';

const MINUTE = 60_000;

const HOUR = 60 * MINUTE;

const DAY = 24 * HOUR;

export const ago = (at: number, now = Date.now()) => {
  const gone = Math.max(0, now - at);
  if (gone < MINUTE) return 'just now';
  if (gone < HOUR) return `${Math.floor(gone / MINUTE)} min ago`;
  if (gone < DAY) return `${Math.floor(gone / HOUR)} h ago`;
  return new Date(at).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
};

export const when = (at: number) => {
  const date = new Date(at);
  const time = date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return `today at ${time}`;
  const tomorrow = new Date(today.getTime() + DAY);
  if (date.toDateString() === tomorrow.toDateString())
    return `tomorrow at ${time}`;
  return `${date.toLocaleDateString(undefined, { weekday: 'long' })} at ${time}`;
};

const STATE: Readonly<
  Record<
    ShownSession['state'],
    { readonly tone: StatusTone; readonly text: string }
  >
> = {
  running: { tone: 'busy', text: 'Running' },
  waiting: { tone: 'busy', text: 'Needs you' },
  done: { tone: 'ready', text: 'Done' },
  failed: { tone: 'failed', text: 'Failed' },
  stopped: { tone: 'idle', text: 'Stopped' },
};

export const stateOf = (session: ShownSession) => STATE[session.state];

export function SessionItem({
  session,
  showBot,
  showComputer,
  onOpen,
}: {
  readonly session: ShownSession;
  readonly showBot: boolean;
  readonly showComputer: boolean;
  readonly onOpen: () => void;
}) {
  const state = stateOf(session);
  const said =
    session.state === 'failed' && session.error !== null
      ? session.error
      : session.last;
  const caption = [state.text, showComputer ? session.computerName : null, said]
    .filter((part) => part !== null && part !== '')
    .join(' · ');
  return (
    <ListItem divider="dot">
      <button type="button" onClick={onOpen} className={rowClass({ lines: 2 })}>
        <ListDot tone={state.tone} stale={!session.online} />
        <ListText>
          <ListTitle>{showBot ? session.botName : session.title}</ListTitle>
          <ListCaption>{caption}</ListCaption>
        </ListText>
        <span className="shrink-0 self-start pt-0.5 text-caption text-muted-foreground tabular-nums">
          {ago(session.updatedAt)}
        </span>
        <ListChevron />
      </button>
    </ListItem>
  );
}

export function BackTitle({
  label,
  onBack,
  children,
}: {
  readonly label: string;
  readonly onBack: () => void;
  readonly children: ReactNode;
}) {
  return (
    <span className="-ms-2.5 flex min-w-0 items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Back to ${label}`}
        onClick={onBack}
        className="shrink-0"
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}

export function UnderTitle({ children }: { readonly children: ReactNode }) {
  return <span className="ps-9 pointer-fine:ps-7">{children}</span>;
}

export function Notice({
  tone = 'quiet',
  children,
}: {
  readonly tone?: 'quiet' | 'alert';
  readonly children: ReactNode;
}) {
  return (
    <p
      role={tone === 'alert' ? 'alert' : undefined}
      className={`rounded-xl px-3.5 py-2.5 text-caption text-pretty ${tone === 'alert' ? 'bg-(--failed-background,var(--muted)) text-(--failed-foreground,var(--destructive))' : 'bg-muted text-muted-foreground'}`}
    >
      {children}
    </p>
  );
}
