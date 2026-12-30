import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Roll } from '@kestack/web-platform/ui/components/roll';
import { Panel } from '../../../shared/panel/index.ts';

const LABELS = ['Follow', 'Following', 'Follow again'] as const;

export function Rolling() {
  const [at, setAt] = useState(0);
  const label = LABELS[at]!;
  return (
    <Panel>
      <div className="flex flex-col items-center gap-6 py-6">
        <Button labels={LABELS} onClick={() => setAt((at + 1) % LABELS.length)}>
          {label}
        </Button>
        <p className="text-label text-muted-foreground">
          The button says <Roll says={label} room={LABELS} />
        </p>
      </div>
    </Panel>
  );
}
