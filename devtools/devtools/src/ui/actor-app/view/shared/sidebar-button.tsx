import { SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useLarge } from '@kestack/web-platform/ui/foundations';
import { PanelLeftIcon } from 'lucide-react';

export function SidebarButton() {
  if (useLarge()) return null;
  return (
    <SidebarTrigger
      aria-label="Open the sidebar"
      render={<Button variant="ghost" size="icon" />}
    >
      <PanelLeftIcon aria-hidden />
    </SidebarTrigger>
  );
}
