import { useSyncExternalStore } from 'react';
import type { ReactElement, ReactNode } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import type { Tab } from '../logic/shared/index.js';

const PHONE = '(max-width: 640px) and (pointer: coarse)';

const watchPhone = (changed: () => void) => {
  const query = globalThis.matchMedia(PHONE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

const onPhone = () => globalThis.matchMedia(PHONE).matches;

export interface DrawerProps {
  readonly title: string;
  readonly open: boolean;
  readonly tab: Tab;
  readonly trigger: ReactElement;
  readonly computers: ReactNode;
  readonly about: ReactNode;
  readonly onOpen: (tab: Tab) => void;
  readonly onClose: () => void;
}

const PANEL = 'min-h-0 flex-1 overflow-y-auto overscroll-contain';

function Sections({
  tab,
  computers,
  about,
  onOpen,
}: Pick<DrawerProps, 'tab' | 'computers' | 'about' | 'onOpen'>) {
  return (
    <Tabs
      value={tab}
      onValueChange={(next) => onOpen(next === 'about' ? 'about' : 'computers')}
      className="min-h-0 flex-1 gap-2"
    >
      <TabsList className="flex w-full shrink-0">
        <TabsTab value="computers" className="flex-1">
          Computers
        </TabsTab>
        <TabsTab value="about" className="flex-1">
          About
        </TabsTab>
      </TabsList>
      <TabsPanel value="computers" className={PANEL}>
        {computers}
      </TabsPanel>
      <TabsPanel value="about" className={PANEL}>
        {about}
      </TabsPanel>
    </Tabs>
  );
}

export function Drawer(props: DrawerProps) {
  const { title, open, trigger, onOpen, onClose } = props;
  const phone = useSyncExternalStore(watchPhone, onPhone, () => false);
  const turned = (next: boolean) => (next ? onOpen('computers') : onClose());
  if (phone)
    return (
      <Dialog phone="drawer" open={open} onOpenChange={turned}>
        <DialogTrigger render={trigger} />
        <DialogContent>
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <div className="flex h-[min(23.5rem,70dvh)] flex-col">
            <Sections {...props} />
          </div>
        </DialogContent>
      </Dialog>
    );
  return (
    <Popover modal="trap-focus" open={open} onOpenChange={turned}>
      <PopoverTrigger render={trigger} />
      <PopoverContent
        side="bottom"
        align="start"
        className="h-[min(25rem,var(--available-height))] w-84 p-3"
      >
        <PopoverTitle className="sr-only">{title}</PopoverTitle>
        <Sections {...props} />
      </PopoverContent>
    </Popover>
  );
}
