import { ExternalLinkIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { TrayScroll } from '@kestack/web-platform/ui/components/tray';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { RemoteShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof RemoteShape>;

type Status = BodyProps['model']['link']['status'];

const START = 'npx @kestack/devtools';

const TITLE: Record<Status, string> = {
  connected: 'Connected',
  looking: 'Looking for DevTools…',
  off: 'Off',
};

const SAYS: Record<Status, string> = {
  connected:
    'DevTools can see and control this app, from its own page or from an agent.',
  looking:
    'DevTools is not running. Start it on this computer, and this app connects by itself.',
  off: 'This app does not connect to DevTools.',
};

function Part({
  label,
  value,
  children,
}: {
  readonly label: string;
  readonly value: string;
  readonly children?: ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center gap-2">
      <div className="min-w-0 flex-1">
        <dt className="text-caption text-muted-foreground">{label}</dt>
        <dd className="truncate text-label font-normal select-all">{value}</dd>
      </div>
      {children}
    </div>
  );
}

export function Body({ model }: BodyProps) {
  const { status, name, devtools } = model.link;
  return (
    <TrayScroll>
      <div className="flex flex-col gap-4 p-4">
        <div role="status" className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-label">
            <span
              aria-hidden
              className={cn(
                'size-2 rounded-full',
                status === 'connected' && 'bg-linked',
                status === 'looking' && 'bg-changed',
                status === 'off' && 'bg-muted-foreground',
              )}
            />
            {TITLE[status]}
          </p>
          <p className="text-caption text-pretty text-muted-foreground">
            {SAYS[status]}
          </p>
        </div>
        <dl className="flex flex-col gap-3">
          {status === 'looking' && (
            <Part label="Start it with" value={START}>
              <CopyButton text={START} label="Copy the command" />
            </Part>
          )}
          {status === 'connected' && name !== null && (
            <Part label="Its name there" value={name} />
          )}
          {status === 'connected' && devtools !== null && (
            <Part label="Its page in DevTools" value={devtools}>
              <CopyButton text={devtools} label="Copy the address" />
            </Part>
          )}
        </dl>
        {status === 'connected' && devtools !== null && (
          <Button
            variant="secondary"
            render={<a href={devtools} target="_blank" rel="noreferrer" />}
          >
            Open in DevTools
            <ExternalLinkIcon aria-hidden />
          </Button>
        )}
      </div>
    </TrayScroll>
  );
}
