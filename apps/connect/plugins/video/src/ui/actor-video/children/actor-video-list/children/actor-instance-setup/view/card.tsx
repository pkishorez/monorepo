import { ListDot } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  Details,
  Progress,
  StepRow,
  Steps,
  useRising,
} from '../../../../../view/shared/index.ts';
import {
  type Blocked,
  commandsOf,
  type SetupLine as SetupLineData,
  type Stage,
} from '../logic/shared/index.ts';
import { CommandBlock, Inline } from './copy.tsx';

type StagesProps = {
  readonly computerName: string;
  readonly stages: ReadonlyArray<Stage>;
  readonly onSetUp: () => void;
};

function StageList({ computerName, stages, onSetUp }: StagesProps) {
  return (
    <Steps label={`Setup on ${computerName}`}>
      {stages.map((stage) => (
        <StepRow
          key={stage.key}
          mark={stage.mark}
          title={stage.title}
          detail={stage.detail}
          action={
            stage.fixable && (
              <Button
                variant="secondary"
                onClick={onSetUp}
                className="mt-2 ml-7 self-start"
              >
                Set up
              </Button>
            )
          }
        />
      ))}
    </Steps>
  );
}

function Problem({ problem }: { readonly problem: string | null }) {
  return (
    problem !== null && (
      <p role="alert" className="pt-2 text-caption text-failed-foreground">
        {problem}
      </p>
    )
  );
}

export function SetupLine({
  line,
  stale,
  problem,
  ...stages
}: StagesProps & {
  readonly line: SetupLineData;
  readonly stale: boolean;
  readonly problem: string | null;
}) {
  const overall = useRising(stages.computerName, line.overall);
  const percent = Math.round(overall * 100);
  return (
    <section aria-label={`Setup on ${stages.computerName}`} className="py-2">
      <div className="flex items-center gap-2 text-caption text-muted-foreground">
        <ListDot tone="busy" stale={stale} line="caption" />
        <span className="min-w-0 flex-1 truncate">{line.label}</span>
        <span className="w-[4ch] shrink-0 text-right tabular-nums">
          {percent}%
        </span>
      </div>
      <Progress
        value={overall}
        label={line.label}
        size="small"
        className="mt-2"
      />
      <Details label="Setup details" className="mt-1">
        <StageList {...stages} />
      </Details>
      <Problem problem={problem} />
    </section>
  );
}

type BlockedCardProps = StagesProps & {
  readonly blocked: ReadonlyArray<Blocked>;
  readonly stale: boolean;
  readonly busy: boolean;
  readonly reason: string | null;
  readonly problem: string | null;
  readonly onRetry: () => void;
};

function Fix({
  blocked,
  busy,
  reason,
  onRetry,
}: Pick<BlockedCardProps, 'blocked' | 'busy' | 'reason' | 'onRetry'>) {
  const commands = commandsOf(blocked);
  return (
    <div className="flex flex-col gap-3 pt-3">
      {blocked.map((each) => (
        <p key={each.key} className="text-body text-pretty">
          <b className="font-medium">{each.message}</b>{' '}
          <Inline text={each.instruction} />
        </p>
      ))}
      {commands.length > 0 && <CommandBlock text={commands.join('\n')} />}
      <Button disabled={busy || reason !== null} onClick={onRetry}>
        {busy && <Spinner aria-hidden />}
        Check again
      </Button>
      {reason !== null && (
        <p className="text-center text-caption text-pretty text-muted-foreground">
          {reason}
        </p>
      )}
    </div>
  );
}

export function BlockedCard({
  blocked,
  stale,
  busy,
  reason,
  problem,
  onRetry,
  ...stages
}: BlockedCardProps) {
  return (
    <section
      aria-label={`Setup on ${stages.computerName}`}
      className="mb-2 flex flex-col rounded-3xl bg-failed-surface p-4 ring-1 ring-failed-border ring-inset"
    >
      <header className="flex items-start gap-2">
        <ListDot tone="failed" stale={stale} line="label" />
        <h3 className="min-w-0 flex-1 text-label text-balance">
          Setup needs you on {stages.computerName}
        </h3>
      </header>
      <Fix blocked={blocked} busy={busy} reason={reason} onRetry={onRetry} />
      <Problem problem={problem} />
      <Details label="Setup details" className="mt-2">
        <StageList {...stages} />
      </Details>
    </section>
  );
}

export function WarnLine({ onSetUp }: { readonly onSetUp: () => void }) {
  return (
    <p className="pb-2 text-caption text-pretty text-stale-foreground">
      Browser sign-in isn’t set up, so some videos may not download.{' '}
      <button
        type="button"
        onClick={onSetUp}
        className="relative font-medium text-foreground underline underline-offset-2 touch-manipulation select-none after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Set up
      </button>
    </p>
  );
}
