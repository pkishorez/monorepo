import { useEffect, useState } from 'react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Roll } from '@kestack/web-platform/ui/components/roll';
import { feedback } from '@kestack/web-platform/ui/foundations';
import { LinePicture } from './line-picture.tsx';
import type { Phase } from './phase.ts';

const COMMAND = 'npx @kestack/connect';

const TITLES = {
  first: 'Bring your Computer',
  another: 'Bring another one',
} as const;

const LINES = {
  idle: 'It shows up here by itself',
  waiting: 'Waiting for your Computer…',
  landed: 'It’s ready to use',
} as const satisfies Record<Phase, string>;

export interface BringComputerProps {
  readonly which: 'first' | 'another';
  readonly email: string;
  readonly arrived: string | null;
  readonly problem: string | null;
}

export function BringComputer({
  which,
  email,
  arrived,
  problem,
}: BringComputerProps) {
  const [hasCopied, setCopied] = useState(false);
  useEffect(() => {
    if (arrived !== null) feedback('done');
  }, [arrived]);
  const phase = arrived !== null ? 'landed' : hasCopied ? 'waiting' : 'idle';
  return (
    <section
      aria-label="Bring a Computer"
      className="mx-auto flex w-full max-w-sm flex-col items-center gap-7 px-1 pt-2 pb-6 text-center"
    >
      <div
        aria-hidden
        className="flex h-50 w-full items-center justify-center text-foreground"
      >
        <LinePicture phase={phase} />
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-screen text-balance">
          <Roll
            says={arrived === null ? TITLES[which] : `${arrived} is here`}
          />
        </h2>
        <p className="mx-auto max-w-[36ch] text-body text-balance text-muted-foreground">
          Run this in a terminal on it, and sign in there as{' '}
          <span className="text-foreground">{email}</span>. Your Apps and files
          stay on it.
        </p>
      </div>
      <div className="flex w-full flex-col gap-3">
        <div
          className="flex items-center gap-2 rounded-card bg-muted py-1.5 pr-1.5 pl-4 text-left"
          onClickCapture={() => setCopied(true)}
        >
          <code className="min-w-0 flex-1 overflow-x-auto font-mono text-label whitespace-nowrap [scrollbar-width:none]">
            {COMMAND}
          </code>
          <CopyButton text={COMMAND} label="Copy the command" variant="surface">
            Copy
          </CopyButton>
        </div>
        <p
          role="status"
          className="flex min-h-6 items-center justify-center gap-2 text-caption text-muted-foreground"
        >
          {(phase === 'waiting' || problem !== null) && (
            <StatusDot tone="busy" />
          )}
          <Roll
            says={problem === null ? LINES[phase] : `${problem}. Trying again.`}
          />
        </p>
      </div>
    </section>
  );
}
