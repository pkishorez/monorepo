import { XIcon } from 'lucide-react';
import { NotSaved } from '@kestack/connect-plugin/ui';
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
import { problemsOf, type ShownSession } from '../logic/shared/index.ts';
import type { BodyProps } from './props.ts';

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

export const fadeOf = (online: boolean) =>
  `transition-opacity duration-200 ease-out ${online ? '' : 'opacity-50'}`;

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
    <ListItem divider="dot" className={fadeOf(session.online)}>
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

export function MissedRow({
  title,
  text,
  online,
  onRetry,
  onDrop,
}: {
  readonly title: string;
  readonly text: string;
  readonly online: boolean;
  readonly onRetry: () => void;
  readonly onDrop: () => void;
}) {
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>{title}</ListTitle>
          <NotSaved
            text={text}
            about={title}
            online={online}
            onRetry={onRetry}
          />
        </ListText>
        <Drop about={title} onDrop={onDrop} />
      </div>
    </ListItem>
  );
}

export function Drop({
  about,
  onDrop,
}: {
  readonly about: string;
  readonly onDrop: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Give up on “${about}”`}
      onClick={onDrop}
      className="-me-2 shrink-0"
    >
      <XIcon aria-hidden />
    </Button>
  );
}

export function Problems({
  self,
  computer,
}: {
  readonly self: BodyProps;
  readonly computer?: string;
}) {
  return problemsOf(self)
    .filter(({ id }) => computer === undefined || id === computer)
    .map(({ id, text }) => (
      <p
        key={id}
        className="rounded-xl bg-muted px-3.5 py-2.5 text-caption text-pretty text-muted-foreground"
      >
        {text}
      </p>
    ));
}
