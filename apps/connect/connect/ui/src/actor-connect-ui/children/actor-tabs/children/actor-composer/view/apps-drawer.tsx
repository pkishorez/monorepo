import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { AppIcon } from '../../../view/shared/index.ts';
import type { appsNow } from '../shared/index.ts';

const countLine = (used: number, all: number) => {
  if (used === all) return 'The Assistant may use all of them';
  if (used === 0) return 'The Assistant uses none of them';
  return `The Assistant may use ${used} of ${all}`;
};

export function AppsDrawer({
  isOpen,
  apps,
  isOff,
  onSwitch,
  onSwitchAll,
  onClose,
}: {
  readonly isOpen: boolean;
  readonly apps: ReturnType<typeof appsNow>;
  readonly isOff: boolean;
  readonly onSwitch: (app: string, isOn: boolean) => void;
  readonly onSwitchAll: (isOn: boolean) => void;
  readonly onClose: () => void;
}) {
  const used = apps.filter(({ isOn }) => isOn).length;
  const hasAll = used === apps.length;
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent hasClose={false} finalFocus="[data-opens=apps]">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <DrawerTitle className="py-0 pr-0 text-title">Apps</DrawerTitle>
            <DrawerDescription className="text-label font-normal">
              {countLine(used, apps.length)}
            </DrawerDescription>
          </div>
          <Button
            variant="quiet"
            haptic="light"
            flush="end"
            disabled={isOff}
            onClick={() => onSwitchAll(!hasAll)}
          >
            {hasAll ? 'None' : 'All'}
          </Button>
        </div>
        <div className="-mx-2 grid max-h-[55dvh] grid-cols-4 gap-y-1.5 overflow-y-auto overscroll-contain py-1">
          {apps.map(({ id, name, icon, isOn }) => (
            <Pressable
              key={id}
              role="switch"
              haptic="light"
              aria-checked={isOn}
              disabled={isOff}
              className="group/app flex min-w-0 flex-col items-center gap-1.5 rounded-surface px-1 py-2 text-label font-normal text-muted-foreground [--press-weight:3] aria-checked:font-medium aria-checked:text-foreground"
              onClick={() => onSwitch(id, !isOn)}
            >
              <span className="grid size-15.5 place-items-center rounded-[1.1875rem] bg-foreground/6 transition-colors duration-200 ease-out group-aria-checked/app:bg-foreground group-aria-checked/app:text-background [&>svg]:size-7">
                <AppIcon icon={icon} />
              </span>
              <span className="max-w-full truncate">{name}</span>
            </Pressable>
          ))}
        </div>
        <DrawerClose
          render={
            <Button
              variant="secondary"
              haptic="light"
              className="h-13 shrink-0 rounded-surface text-control"
            />
          }
        >
          Done
        </DrawerClose>
      </DrawerContent>
    </Drawer>
  );
}
