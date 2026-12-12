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
          <Button variant="secondary">Import contacts</Button>
          <Button>New message</Button>
        </EmptyActions>
      </Empty>
    </Panel>
  );
}
