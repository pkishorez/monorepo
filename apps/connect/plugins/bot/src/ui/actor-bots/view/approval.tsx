import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { ShownApproval } from '../logic/shared/index.ts';
import { ago, fadeOf } from './bits.tsx';

export function ApprovalCard({
  approval,
  answering,
  missed,
  showBot,
  onAnswer,
  onOpen,
}: {
  readonly approval: ShownApproval;
  readonly answering: 'approve' | 'decline' | null;
  readonly missed: boolean;
  readonly showBot: boolean;
  readonly onAnswer: (approve: boolean) => void;
  readonly onOpen?: () => void;
}) {
  const where =
    approval.targetName === null
      ? approval.app
      : `${approval.app} on ${approval.targetName}`;
  const closed = answering !== null || !approval.online;
  return (
    <article
      aria-label={`${approval.botName} asks to ${approval.action.toLowerCase()}${approval.about === null ? '' : ` ${approval.about}`}`}
      className={`flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground ${fadeOf(approval.online)}`}
    >
      <header className="flex flex-col gap-0.5">
        {showBot && (
          <p className="text-caption text-muted-foreground">
            {onOpen === undefined ? (
              approval.botName
            ) : (
              <button
                type="button"
                onClick={onOpen}
                className="underline-offset-2 hover:underline focus-visible:underline"
              >
                {approval.botName}
              </button>
            )}{' '}
            · {ago(approval.askedAt)}
          </p>
        )}
        <h3 className="text-lede font-medium text-pretty">
          {approval.action}
          {approval.about !== null && <> “{approval.about}”</>}
        </h3>
        {missed ? (
          <p
            role="alert"
            className="text-body text-(--failed-foreground,var(--destructive))"
          >
            Couldn’t answer. Try again.
          </p>
        ) : (
          <p className="truncate text-body text-muted-foreground">{where}</p>
        )}
      </header>
      {approval.inputs.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-xl bg-muted px-3.5 py-3 text-body">
          {approval.inputs.map(([key, value]) => (
            <div key={key} className="contents">
              <dt className="text-muted-foreground">{key}</dt>
              <dd className="min-w-0 font-medium wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          disabled={closed}
          onClick={() => onAnswer(false)}
        >
          {answering === 'decline' ? (
            <Spinner aria-label="Declining" />
          ) : (
            'Decline'
          )}
        </Button>
        <Button disabled={closed} onClick={() => onAnswer(true)}>
          {answering === 'approve' ? (
            <Spinner aria-label="Approving" />
          ) : (
            'Approve'
          )}
        </Button>
      </div>
    </article>
  );
}
