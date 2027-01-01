import { useState } from 'react';
import type { ReactNode } from 'react';
import { Slider } from '@kestack/web-platform/ui/components/slider';
import { Panel } from '../../../shared/panel/index.ts';

const LEVELS = ['Low', 'Medium', 'High', 'Max'];

export function States() {
  const [level, setLevel] = useState(1);
  const [volume, setVolume] = useState(40);
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <Example title="A few steps" value={LEVELS[level] ?? ''}>
          <Slider
            aria-label="Thinking"
            value={level}
            max={LEVELS.length - 1}
            hasStops
            onValueChange={setLevel}
          />
        </Example>
        <Example title="A range" value={`${volume}%`}>
          <Slider
            aria-label="Volume"
            value={volume}
            onValueChange={setVolume}
          />
        </Example>
        <Example title="Disabled" value="Off">
          <Slider aria-label="Speed" value={30} disabled />
        </Example>
      </div>
    </Panel>
  );
}

function Example({
  title,
  value,
  children,
}: {
  readonly title: string;
  readonly value: string;
  readonly children: ReactNode;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-border p-4">
      <div className="flex justify-between">
        <h4 className="text-label">{title}</h4>
        <p className="text-caption text-muted-foreground tabular-nums">
          {value}
        </p>
      </div>
      {children}
    </article>
  );
}
