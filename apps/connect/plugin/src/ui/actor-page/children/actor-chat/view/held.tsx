import { Component } from 'react';
import type { ReactNode } from 'react';
import { CheckIcon, XIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Fields } from '../../../../../shared/index.js';
import { type AnyCard, rowsOf } from '../../../../shared/index.js';
import { actionText, type CardLoad, type Line } from '../logic/shared/index.js';

type HeldLine = Extract<Line, { readonly _tag: 'Held' }>;

const CARD_CLASS =
  'my-2 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground';

const DANGER_CLASS = 'border-l-4 border-l-destructive';

function Plain({
  input,
  values,
}: {
  readonly input: Fields | undefined;
  readonly values: Readonly<Record<string, unknown>>;
}) {
  const rows = rowsOf(input, values);
  if (rows.length === 0)
    return <p className="text-body text-muted-foreground">No details.</p>;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-body">
      {rows.map((row) => (
        <div key={row.name} className="contents">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 break-words">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

class Drawn extends Component<
  { readonly fallback: ReactNode; readonly children: ReactNode },
  { readonly broke: boolean }
> {
  override state = { broke: false };

  static getDerivedStateFromError() {
    return { broke: true };
  }

  override render() {
    return this.state.broke ? this.props.fallback : this.props.children;
  }
}

function Loading() {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">Loading the details</span>
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}

function Details({
  line,
  card,
  load,
  input,
}: {
  readonly line: HeldLine;
  readonly card: AnyCard | undefined;
  readonly load: CardLoad | null;
  readonly input: Fields | undefined;
}) {
  const plain = <Plain input={input} values={line.input} />;
  if (card === undefined) return plain;
  if (card.load !== undefined && load === null) return <Loading />;
  if (load?._tag === 'Failed')
    return (
      <>
        {plain}
        <p className="text-caption text-muted-foreground">
          Couldn’t load more about it: {load.why}
        </p>
      </>
    );
  return (
    <Drawn fallback={plain}>
      {card.render({
        input: line.input as never,
        data: load?._tag === 'Loaded' ? load.data : undefined,
      })}
    </Drawn>
  );
}

function Answered({ answer }: { readonly answer: 'approved' | 'declined' }) {
  return (
    <p className="flex items-center gap-1.5 text-label text-muted-foreground">
      {answer === 'approved' ? (
        <CheckIcon aria-hidden className="size-4" />
      ) : (
        <XIcon aria-hidden className="size-4" />
      )}
      {answer === 'approved' ? 'Approved' : 'Declined'}
    </p>
  );
}

function Buttons({
  line,
  answering,
  onAnswer,
}: {
  readonly line: HeldLine;
  readonly answering: boolean;
  readonly onAnswer: (approve: boolean) => void;
}) {
  const decline = (
    <Button
      variant={line.risk === 'danger' ? 'secondary' : 'ghost'}
      disabled={answering}
      onClick={() => onAnswer(false)}
    >
      Decline
    </Button>
  );
  if (line.risk === 'warning')
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={answering} onClick={() => onAnswer(true)}>
          Approve
        </Button>
        {decline}
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {decline}
      <Button
        variant="destructive"
        className="ms-auto"
        disabled={answering}
        onClick={() => onAnswer(true)}
      >
        {actionText(line.action)}
      </Button>
    </div>
  );
}

export function Held({
  line,
  card,
  load,
  input,
  answering,
  onAnswer,
}: {
  readonly line: HeldLine;
  readonly card: AnyCard | undefined;
  readonly load: CardLoad | null;
  readonly input: Fields | undefined;
  readonly answering: boolean;
  readonly onAnswer: (approve: boolean) => void;
}) {
  const title = actionText(line.action);
  return (
    <section
      aria-label={`${title}, ${line.answer === null ? 'waiting for you' : line.answer}`}
      data-risk={line.risk}
      className={cn(CARD_CLASS, line.risk === 'danger' && DANGER_CLASS)}
    >
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="text-label font-medium">{title}</h3>
        {line.answer === null ? (
          <span className="text-caption text-muted-foreground">
            {line.risk === 'danger' ? 'Can’t be undone' : 'Needs your OK'}
          </span>
        ) : null}
      </header>
      <Details line={line} card={card} load={load} input={input} />
      {line.answer === null ? (
        <Buttons line={line} answering={answering} onAnswer={onAnswer} />
      ) : (
        <Answered answer={line.answer} />
      )}
    </section>
  );
}
