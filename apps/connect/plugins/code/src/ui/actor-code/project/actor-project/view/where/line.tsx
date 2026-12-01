import {
  CheckIcon,
  ChevronDownIcon,
  FolderIcon,
  GitBranchIcon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { HARNESS_NAMES, type Harness } from '@kestack/connect-plugin-code/api';
import {
  isNotGit,
  type ProjectShape,
  type StepLine,
  stepsOf,
  whereLineOf,
} from '../../logic/shared/index.ts';

type Self = ViewPropsOf<typeof ProjectShape>;

const stepWords = (line: StepLine, harness: Harness) => {
  const done = line.state === 'done';
  switch (line.step) {
    case 'switchingBranch':
      return done ? 'Switched the main folder' : 'Switching the main folder…';
    case 'makingWorktree':
      return done ? 'Made a worktree' : 'Making a worktree…';
    case 'startingHarness':
      return done
        ? `Started ${HARNESS_NAMES[harness]}`
        : `Starting ${HARNESS_NAMES[harness]}…`;
  }
};

function Steps({
  steps,
  harness,
}: {
  readonly steps: ReadonlyArray<StepLine>;
  readonly harness: Harness | null;
}) {
  return (
    <ol aria-live="polite" className="flex flex-col gap-1">
      {steps.length === 0 || harness === null ? (
        <li className="flex items-center gap-2 text-caption text-muted-foreground">
          <Spinner aria-hidden />
          Starting…
        </li>
      ) : (
        steps.map((line) => (
          <li
            key={line.step}
            className="flex items-center gap-2 text-caption text-muted-foreground"
          >
            {line.state === 'done' ? (
              <CheckIcon aria-hidden className="size-4" />
            ) : (
              <Spinner aria-hidden />
            )}
            {stepWords(line, harness)}
          </li>
        ))
      )}
    </ol>
  );
}

export function WhereLine(self: Self) {
  const { model, send } = self;
  if (model.sending !== null && model.sending._tag !== 'Confirming')
    return (
      <Steps
        steps={stepsOf(self) ?? []}
        harness={
          model.sending._tag === 'Starting' ? model.sending.start.harness : null
        }
      />
    );
  if (isNotGit(self))
    return (
      <p className="flex items-center gap-2 text-caption text-muted-foreground">
        <FolderIcon aria-hidden className="size-4" />
        main folder · not a git repository
      </p>
    );
  return (
    <Button
      variant="quiet"
      size="xs"
      flush="start"
      aria-label={`Where it runs: ${whereLineOf(self)}`}
      onClick={() => send({ _tag: 'WhereOpened' })}
    >
      <GitBranchIcon aria-hidden />
      <span className="truncate">{whereLineOf(self)}</span>
      <ChevronDownIcon aria-hidden />
    </Button>
  );
}
