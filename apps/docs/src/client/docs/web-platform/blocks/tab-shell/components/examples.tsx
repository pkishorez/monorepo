import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  TabShell,
  TabShellPanel,
} from '@kestack/web-platform/ui/blocks/tab-shell';
import { InboxIcon, ListChecksIcon, SettingsIcon } from 'lucide-react';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Three places, one at the end, and a badge on one. Each panel counts how
 * often it was drawn, so switching back shows it was kept.
 */

const TABS = [
  { id: 'inbox', label: 'Inbox', icon: <InboxIcon aria-hidden /> },
  {
    id: 'todos',
    label: 'Todos',
    icon: <ListChecksIcon aria-hidden />,
    badge: <StatusDot tone="busy" />,
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: <SettingsIcon aria-hidden />,
    end: true,
  },
];

function Kept({ name }: { readonly name: string }) {
  const [presses, setPresses] = useState(0);
  return (
    <div className="grid flex-1 place-items-center p-6 text-center">
      <div className="space-y-3">
        <p className="text-body">{name}</p>
        <button
          type="button"
          onClick={() => setPresses((count) => count + 1)}
          className="rounded-full bg-muted px-4 py-2 text-label"
        >
          Pressed {presses} times
        </button>
      </div>
    </div>
  );
}

export function Example() {
  const [current, setCurrent] = useState('inbox');
  return (
    <Panel>
      <div className="h-96 overflow-hidden rounded-xl border border-border">
        <TabShell
          aria-label="Example"
          tabs={TABS}
          current={current}
          onSelect={setCurrent}
          className="h-full"
        >
          {TABS.map((tab) => (
            <TabShellPanel key={tab.id} id={tab.id}>
              <Kept name={tab.label} />
            </TabShellPanel>
          ))}
        </TabShell>
      </div>
    </Panel>
  );
}
