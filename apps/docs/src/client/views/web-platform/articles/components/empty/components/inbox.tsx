import { useState } from 'react';
import { InboxIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Panel } from '../../../shared/panel/index.ts';

export function Inbox() {
  const [empty, clear] = useState(false);
  if (!empty)
    return (
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-label">Welcome to your inbox</span>
          <Button variant="secondary" onClick={() => clear(true)}>
            Clear inbox
          </Button>
        </div>
      </Panel>
    );
  return (
    <Panel>
      <Empty className="rounded-xl border border-dashed border-border">
        <EmptyIcon>
          <InboxIcon />
        </EmptyIcon>
        <EmptyTitle>No messages yet</EmptyTitle>
        <EmptyDescription>
          Messages you send and receive show up here.
        </EmptyDescription>
        <EmptyActions>
          <Button onClick={() => clear(false)}>Restore message</Button>
        </EmptyActions>
      </Empty>
    </Panel>
  );
}
