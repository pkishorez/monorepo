import type { ReactNode } from 'react';
import { PanelLeftIcon } from 'lucide-react';
import {
  SidebarClose,
  SidebarHeader,
  SidebarPanel,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Logo, SOURCE, Theme } from '../frame/index.ts';

export function MenuPanel({
  label,
  top,
  isBeside = false,
  children,
}: {
  readonly label: string;
  readonly top?: ReactNode;
  readonly isBeside?: boolean;
  readonly children: ReactNode;
}) {
  const { theme, setTheme } = Theme.useTheme();
  return (
    <SidebarPanel
      aria-label="Sidebar"
      className={
        isBeside
          ? 'md:w-64 md:shrink-0 md:border-r-(length:--hairline) md:border-border'
          : ''
      }
    >
      <SidebarHeader
        end={
          <SidebarClose
            aria-label="Close sidebar"
            className={isBeside ? 'md:hidden' : ''}
            render={<Button variant="ghost" size="icon" />}
          >
            <PanelLeftIcon aria-hidden />
          </SidebarClose>
        }
      >
        <Logo />
      </SidebarHeader>
      {top && <div className="px-3 pt-2 pb-1">{top}</div>}
      <nav
        aria-label={label}
        data-sidebar-scroll
        className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-2 pt-3 pb-6"
      >
        {children}
      </nav>
      <div className="flex items-center justify-between px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          render={<a href={SOURCE} target="_blank" rel="noreferrer" />}
        >
          GitHub
        </Button>
        <ThemePicker value={theme} onValueChange={setTheme} />
      </div>
    </SidebarPanel>
  );
}
