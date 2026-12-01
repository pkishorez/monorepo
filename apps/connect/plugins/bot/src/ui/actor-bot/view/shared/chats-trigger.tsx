import { PanelLeftIcon } from 'lucide-react';
import { SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';

export function ChatsTrigger() {
  return (
    <SidebarTrigger
      aria-label="Chats"
      render={<Button variant="ghost" size="icon" />}
    >
      <PanelLeftIcon aria-hidden />
    </SidebarTrigger>
  );
}
