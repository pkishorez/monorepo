import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import {
  STATUS_TONES,
  StatusDot,
} from '@kestack/web-platform/ui/blocks/status-dot';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { useState } from 'react';
import { Panel, useClock } from '../../../shared/panel/index.ts';

const WORDS: Record<StatusTone, string> = {
  ready: 'Ready',
  busy: 'Starting',
  waiting: 'Needs you',
  failed: 'Failed',
  idle: 'Stopped',
};

export function Tones() {
  return (
    <Panel>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {STATUS_TONES.map((tone) => (
          <div
            key={tone}
            className="flex h-16 flex-col items-center justify-center gap-1 rounded-card bg-muted/50"
          >
            <span className="flex items-center gap-2 text-label">
              <StatusDot tone={tone} />
              {WORDS[tone]}
            </span>
            <span className="font-mono text-caption text-muted-foreground">
              {`tone="${tone}"`}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function Sizes() {
  return (
    <Panel>
      <div className="flex items-center justify-center gap-8 py-4">
        <span className="flex items-center gap-2 text-label">
          <StatusDot tone="ready" />
          default, 6px
        </span>
        <span className="flex items-center gap-2 text-label">
          <StatusDot tone="ready" size="large" />
          large, 8px
        </span>
      </div>
    </Panel>
  );
}

function Seen({ ago }: { readonly ago: number }) {
  const now = useClock();
  return (
    <span>
      Seen {now === null ? '…' : <Freshness at={now - ago * 60_000} />}
    </span>
  );
}

const COMPUTERS: ReadonlyArray<{
  readonly name: string;
  readonly tone: StatusTone;
  readonly word: string;
  readonly seen: number;
}> = [
  { name: 'ada-macbook', tone: 'ready', word: 'Online', seen: 1 },
  { name: 'studio-mini', tone: 'busy', word: 'Starting', seen: 3 },
  { name: 'build-box', tone: 'failed', word: 'Failed', seen: 40 },
  { name: 'old-laptop', tone: 'idle', word: 'Offline', seen: 3000 },
];

export function Stale() {
  const [offline, setOffline] = useState(false);
  return (
    <Panel>
      <label className="mb-3 flex items-center justify-between gap-3 px-1 text-label">
        This phone is offline
        <Switch checked={offline} onCheckedChange={setOffline} />
      </label>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {COMPUTERS.map((computer) => (
          <li key={computer.name} className="flex items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1 truncate text-label">
              {computer.name}
            </span>
            <span className="flex shrink-0 items-center gap-2 text-caption text-muted-foreground">
              <StatusDot tone={computer.tone} stale={offline} />
              {offline ? <Seen ago={computer.seen} /> : computer.word}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
