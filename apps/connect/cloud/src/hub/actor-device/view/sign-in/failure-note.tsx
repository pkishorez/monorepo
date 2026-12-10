import { CircleAlert } from 'lucide-react';
import type { Failure } from '../../logic/shared/index.ts';

const TITLES = {
  google: 'Couldn’t sign in',
  switch: 'Couldn’t switch account',
} as const;

export function FailureNote({ failed }: { readonly failed: Failure }) {
  return (
    <div
      role="alert"
      className="flex animate-arrive gap-3 rounded-xl border border-failed-border bg-failed-surface p-3 [animation-delay:0ms] motion-reduce:animate-none"
    >
      <CircleAlert
        aria-hidden
        className="mt-0.5 size-4 shrink-0 text-failed-foreground"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-label text-failed-foreground">
          {TITLES[failed.action]}
        </p>
        <p className="text-caption text-pretty text-muted-foreground">
          {/try again/i.test(failed.reason)
            ? failed.reason
            : `${failed.reason} Try again.`}
        </p>
      </div>
    </div>
  );
}
