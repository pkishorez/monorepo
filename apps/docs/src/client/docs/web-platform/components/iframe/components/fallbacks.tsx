import { Button } from '@kestack/web-platform/ui/components/button';
import {
  IFrame,
  KestackLoading,
} from '@kestack/web-platform/ui/components/iframe';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * What each fallback looks like in a box while its page loads, then one
 * frame for real: Load again starts it over, and it fades in.
 */

const PAGE = `data:text/html,${encodeURIComponent(
  '<body style="margin:0;display:grid;place-items:center;height:100vh;font:14px system-ui;background:#2563eb;color:white">Loaded</body>',
)}`;

const FALLBACKS: ReadonlyArray<{
  readonly title: string;
  readonly code: string;
  readonly shown: ReactNode;
}> = [
  { title: 'Default', code: 'no fallback', shown: <KestackLoading /> },
  { title: 'Nothing', code: 'fallback={null}', shown: null },
  { title: 'Your own', code: 'fallback={<Spinner />}', shown: <Spinner /> },
];

export function Fallbacks() {
  return (
    <Panel>
      <div className="grid w-full gap-3 sm:grid-cols-3">
        {FALLBACKS.map((each) => (
          <figure key={each.title} className="space-y-2">
            <div className="grid h-32 place-items-center rounded-lg border border-border bg-background">
              {each.shown}
            </div>
            <figcaption className="text-caption text-muted-foreground">
              {each.title}
              <span className="ms-2 font-mono">{each.code}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Panel>
  );
}

export function Live() {
  const [round, setRound] = useState(0);
  return (
    <Panel>
      <div className="flex flex-col items-start gap-3">
        <IFrame
          key={round}
          src={PAGE}
          title="A page"
          className="h-32 w-full rounded-lg border border-border"
        />
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setRound((at) => at + 1)}
        >
          Load again
        </Button>
      </div>
    </Panel>
  );
}
