import { CheckIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { keyOf } from '../../../logic/shared/index.ts';
import type { Instance } from '../../../logic/shared/index.ts';
import {
  groupsOf,
  instanceLineOf,
  isStale,
  toneOf,
} from '../logic/shared/index.ts';

type PickerProps = {
  readonly open: boolean;
  readonly online: boolean;
  readonly instances: ReadonlyArray<Instance>;
  readonly shown: string | null;
  readonly onPick: (instance: string) => void;
  readonly onClose: () => void;
};

export function Picker(props: PickerProps) {
  return (
    <Drawer
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>Show to-dos from</DrawerTitle>
        <DrawerDescription>
          Each Instance keeps its own list. This phone remembers your pick.
        </DrawerDescription>
        <div className="-mx-1 flex flex-col gap-5 pt-4 pb-2">
          {groupsOf(props.instances).map((group) => (
            <section key={group.computer} aria-label={group.name}>
              <h3 className="px-1 pb-1.5 text-caption text-muted-foreground">
                {group.name}
              </h3>
              <ul className="flex flex-col">
                {group.instances.map((instance) => {
                  const key = keyOf(instance);
                  const current = key === props.shown;
                  return (
                    <li key={key}>
                      <Button
                        variant="ghost"
                        aria-current={current || undefined}
                        onClick={() => props.onPick(key)}
                        className="h-auto min-h-14 w-full justify-start px-1 py-2 text-left font-normal active:scale-100 active:bg-accent [&>span:first-child]:w-full [&>span:first-child]:gap-3"
                      >
                        <StatusDot
                          tone={toneOf(instance)}
                          stale={isStale(props.online, instance)}
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-mono text-body">
                            {instance.name}
                          </span>
                          <span className="truncate text-caption text-muted-foreground">
                            {instanceLineOf(props.online, instance)}
                          </span>
                        </span>
                        {current && (
                          <CheckIcon aria-hidden className="size-5 shrink-0" />
                        )}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
