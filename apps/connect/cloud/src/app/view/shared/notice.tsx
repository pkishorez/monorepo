import { useState } from 'react';
import { CheckIcon, CopyIcon, LaptopIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';

export function SignedOut() {
  return (
    <section className="flex flex-col gap-3 pt-8">
      <h1 className="text-title">Your Computers, anywhere</h1>
      <p className="max-w-prose text-body text-muted-foreground">
        Reach your own Computers from any device, and use the Plugins they run.
        Sign in at the top to start.
      </p>
    </section>
  );
}

const STEPS = [
  {
    title: 'Open a terminal on the Computer',
    body: 'The one you want to reach from here: a laptop, a desktop, a server.',
  },
  {
    title: 'Run Connect',
    body: null,
  },
  {
    title: 'Sign in as you',
    body: 'Use this same account. It shows up here a few seconds later.',
  },
] as const;

const COMMAND = 'npx ke-connect';

function CopyCommand() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-1 rounded-lg bg-muted py-1 pr-1 pl-3">
      <code className="min-w-0 flex-1 font-mono text-body wrap-anywhere">
        {COMMAND}
      </code>
      <Button
        variant="ghost"
        size="icon"
        aria-label={copied ? 'Copied' : 'Copy command'}
        onClick={() =>
          navigator.clipboard.writeText(COMMAND).then(() => setCopied(true))
        }
      >
        {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
      </Button>
    </div>
  );
}

export function NoComputer() {
  return (
    <section className="flex flex-col gap-8 pt-6">
      <div className="flex flex-col gap-3">
        <span
          aria-hidden
          className="flex size-12 items-center justify-center rounded-xl bg-muted text-foreground"
        >
          <LaptopIcon className="size-6" />
        </span>
        <h1 className="text-title">Connect your first Computer</h1>
        <p className="max-w-prose text-body text-muted-foreground">
          Reach your own Computer from this phone, and use the Plugins it runs.
          Set it up once, on the Computer itself.
        </p>
      </div>
      <ol className="flex flex-col gap-6">
        {STEPS.map((step, at) => (
          <li key={step.title} className="flex gap-4">
            <span
              aria-hidden
              className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border text-caption tabular-nums"
            >
              {at + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
              <p className="text-label">{step.title}</p>
              {step.body === null ? (
                <CopyCommand />
              ) : (
                <p className="text-caption text-muted-foreground">
                  {step.body}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p
        role="status"
        className="flex items-center gap-2 text-caption text-muted-foreground"
      >
        <Spinner aria-hidden />
        Waiting for your Computer…
      </p>
    </section>
  );
}

export function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-3 pt-4">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  );
}
