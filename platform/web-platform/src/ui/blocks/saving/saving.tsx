import { useState } from 'react';
import { CheckIcon, InfoIcon } from 'lucide-react';
import { Button } from '../../components/button/index.ts';
import { cn } from '../../foundations/index.ts';
import {
  DIMMED_CLASS,
  MARK_CLASS,
  SAVED_CLASS,
  SAVING_CLASS,
} from './styles.ts';

/** How far a change is: saved, on its way, waiting until it can go, or refused. */
export type SavingStatus = 'saved' | 'sending' | 'queued' | 'failed';

const isUnsent = (status: SavingStatus) =>
  status === 'sending' || status === 'queued';

/** The class for what changed: dimmed until the change is saved, then it lights up. */
export const savingClass = (status: SavingStatus) =>
  cn(SAVING_CLASS, isUnsent(status) && DIMMED_CLASS);

export type SavingProps = {
  readonly status: SavingStatus;
  /** The name of the button of a change that failed: "Why “Buy milk” is not saved". */
  readonly why: string;
  /** Opens what it says about that, such as a `NotSaved`. */
  readonly onWhy: () => void;
  readonly className?: string;
};

/**
 * How far the change of a row or a message is, beside it.
 *
 * Nothing once it is saved and "In queue" while it waits. A check lands for a
 * moment when it arrives, and a change that failed has a button that says why.
 */
export function Saving({ status, why, onWhy, className }: SavingProps) {
  const [before, setBefore] = useState(status);
  const [hasArrived, setArrived] = useState(false);
  if (status !== before) {
    setBefore(status);
    setArrived(status === 'saved' && isUnsent(before));
  }
  if (status === 'failed')
    return (
      <Button
        variant="ghost"
        size="icon"
        className={cn('text-destructive', className)}
        aria-label={why}
        onClick={onWhy}
      >
        <InfoIcon aria-hidden />
      </Button>
    );
  return (
    <span role="status" className={cn(MARK_CLASS, className)}>
      {status === 'sending' && <span className="sr-only">Sending</span>}
      {status === 'queued' && 'In queue'}
      {hasArrived && (
        <CheckIcon
          aria-hidden
          className={SAVED_CLASS}
          onAnimationEnd={() => setArrived(false)}
        />
      )}
    </span>
  );
}
