import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

const TASKS = [
  'Water the plants',
  'Answer the letter from the bank',
  'Book the train for Friday',
];

export function Rows() {
  const [round, setRound] = useState(0);
  const [left, setLeft] = useState(TASKS);
  const done = (task: string) =>
    setLeft((tasks) => tasks.filter((other) => other !== task));
  return (
    <Panel>
      <div className="overflow-hidden rounded-lg border border-border">
        {left.map((task) => (
          <SwipeRow
            key={`${round}-${task}`}
            direction="right"
            tone="quiet"
            label="Done"
            onSwipe={() => done(task)}
          >
            <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border bg-background px-4 py-2 last:border-b-0">
              <span className="text-body">{task}</span>
              <Button variant="secondary" onClick={() => done(task)}>
                Done
              </Button>
            </div>
          </SwipeRow>
        ))}
        {left.length === 0 && (
          <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
            <span className="text-body text-muted-foreground">
              Nothing left to do.
            </span>
            <Button
              variant="secondary"
              onClick={() => {
                setLeft(TASKS);
                setRound((count) => count + 1);
              }}
            >
              Start again
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}
