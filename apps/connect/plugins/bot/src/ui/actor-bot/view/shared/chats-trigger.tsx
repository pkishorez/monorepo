import { PanelLeftIcon } from 'lucide-react';
import { SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';

export function ChatsTrigger() {
  return (
    <SidebarTrigger
      aria-label="Chats"
      className="inline-flex size-11 touch-manipulation items-center justify-center rounded-md text-foreground transition-[background-color,scale] duration-150 ease-out outline-none select-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.97] [&_svg]:size-5"
    >
      <PanelLeftIcon aria-hidden />
    </SidebarTrigger>
  );
}
