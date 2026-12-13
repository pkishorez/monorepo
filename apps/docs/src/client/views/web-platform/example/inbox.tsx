import { useState } from 'react';
import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';

const tasks = [
  'Choose a location',
  'Check the sunrise time',
  'Charge the camera',
  'Pack a tripod',
];
const subjects = [
  'Early light',
  'The horizon',
  'Soft shadows',
  'After dark',
  'Color temperature',
  'Depth of field',
];
const lessons = Array.from(
  { length: 36 },
  (_, i) =>
    subjects[i % subjects.length] +
    ' · Study ' +
    (1 + Math.floor(i / subjects.length)),
);

export function Inbox({ tabs }: { readonly tabs: boolean }) {
  const [done, setDone] = useState<readonly string[]>(
    tabs ? lessons.slice(18) : [],
  );
  const [last, change] = useState<string | null>(null);
  function toggle(name: string) {
    setDone((items) =>
      items.includes(name)
        ? items.filter((item) => item !== name)
        : [...items, name],
    );
    change(name);
  }
  function rows(finished: boolean) {
    const names = (tabs ? lessons : tasks).filter(
      (name) => done.includes(name) === finished,
    );
    const label = finished ? 'Restore' : 'Done';
    return names.length === 0 ? (
      <p role="status" className="py-12 text-center text-muted-foreground">
        {finished ? 'Nothing finished yet' : 'All caught up'}
      </p>
    ) : (
      names.map((name) => (
        <SwipeRow
          key={name}
          label={label}
          tone="quiet"
          direction={finished ? 'left' : 'right'}
          onSwipe={() => toggle(name)}
        >
          <div className="flex min-h-16 items-center justify-between gap-3 border-b border-border bg-background py-2">
            <span>{name}</span>
            <Button variant="secondary" onClick={() => toggle(name)}>
              {label}
            </Button>
          </div>
        </SwipeRow>
      ))
    );
  }
  return (
    <>
      {tabs ? (
        <Tabs fill defaultValue="next">
          <TabsList aria-label="Reading list" className="w-full">
            <TabsTab value="next">Up next</TabsTab>
            <TabsTab value="done">Finished</TabsTab>
          </TabsList>
          <TabsPanels>
            <TabsPanel value="next">{rows(false)}</TabsPanel>
            <TabsPanel value="done">{rows(true)}</TabsPanel>
          </TabsPanels>
        </Tabs>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">{rows(false)}</div>
      )}
      {last && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 pt-3 text-control"
        >
          <span>
            {last} · {done.includes(last) ? 'Done' : 'Restored'}
          </span>
          <Button
            variant="ghost"
            onClick={() => {
              toggle(last);
              change(null);
            }}
          >
            Undo
          </Button>
        </div>
      )}
    </>
  );
}
