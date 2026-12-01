import { MessageSquareIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';

export function BotEmpty() {
  return (
    <Empty className="flex-1">
      <EmptyIcon>
        <MessageSquareIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>Pick a chat</EmptyTitle>
      <EmptyDescription>Or press N to start a new one.</EmptyDescription>
    </Empty>
  );
}
