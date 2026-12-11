import {
  CircleAlertIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  HandIcon,
} from 'lucide-react';
import { NotSaved } from '@kestack/connect-plugin/ui';
import { Message, Writing } from '@kestack/web-platform/ui/blocks/chat';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  approvalsOfSession,
  answeringOf,
  type Line,
  missedOf,
  type ShownSession,
  transcriptOf,
} from '../logic/shared/index.ts';
import { ApprovalCard } from './approval.tsx';
import { Drop } from './bits.tsx';
import type { BodyProps } from './props.ts';

const OUTCOME = {
  pending: { icon: CircleDashedIcon, text: '' },
  done: { icon: CircleCheckIcon, text: '' },
  waiting: { icon: HandIcon, text: 'Asked you first' },
  refused: { icon: CircleAlertIcon, text: 'Didn’t work' },
} as const;

function Tool({
  line,
}: {
  readonly line: Extract<Line, { readonly kind: 'tool' }>;
}) {
  const outcome = OUTCOME[line.outcome];
  const Icon = outcome.icon;
  return (
    <div className="flex items-start gap-2.5 text-body text-muted-foreground">
      <Icon
        aria-hidden
        className={`mt-0.5 size-4 shrink-0 ${line.outcome === 'refused' ? 'text-(--failed-foreground,var(--destructive))' : ''}`}
      />
      <span className="min-w-0 text-pretty">
        <span className="text-foreground">{line.label}</span>
        {line.detail !== null && <> · {line.detail}</>}
        {outcome.text !== '' && <> · {outcome.text}</>}
        {line.outcome === 'refused' && line.output !== '' && (
          <span className="mt-0.5 line-clamp-2 block text-caption">
            {line.output}
          </span>
        )}
      </span>
    </div>
  );
}

function Said({ line }: { readonly line: Line }) {
  switch (line.kind) {
    case 'you':
      return (
        <Message from="user">
          <p className="whitespace-pre-wrap">{line.text}</p>
        </Message>
      );
    case 'reply':
      return (
        <Message from="reply">
          <Markdown>{line.text}</Markdown>
        </Message>
      );
    case 'tool':
      return <Tool line={line} />;
    case 'note':
      return (
        <p className="text-center text-caption text-pretty text-muted-foreground">
          {line.text}
        </p>
      );
    case 'failed':
      return (
        <p
          role="alert"
          className="text-caption text-pretty text-(--failed-foreground,var(--destructive))"
        >
          {line.text}
        </p>
      );
  }
}

export function Session({
  self,
  session,
}: {
  readonly self: BodyProps;
  readonly session: ShownSession;
}) {
  const { send } = self;
  const lines = transcriptOf(self);
  const approvals = approvalsOfSession(self, session).filter(
    ({ state }) => state === 'waiting',
  );
  const missed = missedOf(self, session.computer, 'Send', 'Stop').filter(
    ({ change }) => change.session === session.id,
  );
  if (lines === null && !session.online)
    return (
      <p className="flex flex-1 items-center justify-center px-8 text-center text-body text-pretty text-muted-foreground">
        You can read this once {session.computerName} is back.
      </p>
    );
  if (lines === null)
    return (
      <div aria-busy className="flex flex-col gap-4">
        <Skeleton className="ms-auto h-10 w-2/3 rounded-2xl" />
        <Skeleton className="h-4 w-4/5 rounded-full" />
        <Skeleton className="h-4 w-3/5 rounded-full" />
      </div>
    );
  return (
    <div className="flex flex-col gap-5" aria-live="polite">
      {lines.map((line) => (
        <Said key={line.id} line={line} />
      ))}
      {session.state === 'running' && (
        <Writing label={`${session.botName} is working`} />
      )}
      {approvals.map((approval) => (
        <ApprovalCard
          key={approval.id}
          approval={approval}
          answering={answeringOf(self, approval.id)}
          missed={missedOf(self, approval.computer, 'Answer').some(
            ({ change }) => change.approval === approval.id,
          )}
          showBot={false}
          onAnswer={(approve) =>
            send({
              _tag: 'Answered',
              computer: approval.computer,
              approval: approval.id,
              approve,
            })
          }
        />
      ))}
      {session.state === 'failed' &&
        session.error !== null &&
        !lines.some((line) => line.kind === 'failed') && (
          <p
            role="alert"
            className="text-caption text-pretty text-(--failed-foreground,var(--destructive))"
          >
            {session.error}
          </p>
        )}
      {session.state === 'stopped' && session.error !== null && (
        <p className="text-center text-caption text-pretty text-muted-foreground">
          {session.error}
        </p>
      )}
      {missed.map((each) => {
        const { change } = each;
        const retry = () => send({ ...each, _tag: 'ChangeRetried' });
        if (change._tag === 'Stop')
          return session.state !== 'running' ? null : (
            <NotSaved
              key="stop"
              text="Not stopped"
              about="Stop"
              online={session.online}
              onRetry={retry}
            />
          );
        return (
          <div key={change.text} className="flex flex-col gap-1">
            <Message from="user">
              <p className="whitespace-pre-wrap">{change.text}</p>
            </Message>
            <div className="flex items-center gap-2 self-end">
              <NotSaved
                text={each.why === null ? 'Not sent' : `Not sent, ${each.why}`}
                about={change.text}
                online={session.online}
                onRetry={retry}
              />
              <Drop
                about={change.text}
                onDrop={() => send({ ...each, _tag: 'Dropped' })}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
