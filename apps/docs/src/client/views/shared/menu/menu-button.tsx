import { PanelLeftIcon } from 'lucide-react';
import { SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';

export function MenuButton() {
  return (
    <SidebarTrigger
      aria-label="Open sidebar"
      render={<Button variant="ghost" size="icon" />}
    >
      <PanelLeftIcon aria-hidden />
    </SidebarTrigger>
  );
}
