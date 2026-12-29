import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import {
  List,
  ListItem,
  ListSection,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import type { YourApp } from '../../../../shared/index.ts';
import { usesLine } from '../../shared/index.ts';

const STAYS = 'A chat stays with the agent it began with.';

export function Uses({
  title,
  computer,
  agent,
  apps,
  without,
  isOff,
  children,
  onApp,
}: {
  readonly title: string;
  readonly computer: string;
  readonly agent: string | null;
  readonly apps: ReadonlyArray<YourApp>;
  readonly without: ReadonlyArray<string>;
  readonly isOff: boolean;
  readonly children?: ReactNode;
  readonly onApp: (app: string, isOn: boolean) => void;
}) {
  const [isOpen, setOpen] = useState(false);
  const line = usesLine(agent, apps, without);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="min-w-0 shrink text-muted-foreground"
        aria-label={`${title} ${line}`}
        onClick={() => setOpen(true)}
      >
        <span className="min-w-0 truncate">{line}</span>
        <ChevronDownIcon aria-hidden />
      </Button>
      <Drawer open={isOpen} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerTitle>{title}</DrawerTitle>
          <ListSection title={`Agent on ${computer}`} className="mt-2">
            <List card aria-label="Agent">
              <ListItem>
                {children ?? (
                  <p className="flex min-h-11 items-center px-(--gutter) text-control">
                    {agent ?? 'It was removed'}
                  </p>
                )}
              </ListItem>
            </List>
            <p className="pt-2 text-caption text-pretty text-muted-foreground">
              {STAYS}
            </p>
          </ListSection>
          {apps.length > 0 && (
            <ListSection title="Apps">
              <List card aria-label="Apps">
                {apps.map(({ id, name, description }) => (
                  <ListItem key={id}>
                    <SwitchRow
                      className="px-(--gutter)"
                      title={name}
                      caption={description}
                      checked={!without.includes(id)}
                      disabled={isOff}
                      onCheckedChange={(isOn) => onApp(id, isOn)}
                    />
                  </ListItem>
                ))}
              </List>
            </ListSection>
          )}
          <p className="pt-3 text-caption text-pretty text-muted-foreground">
            Scheduling and memory are always there.
          </p>
          <DrawerActions>
            <DrawerClose render={<Button />}>Done</DrawerClose>
          </DrawerActions>
        </DrawerContent>
      </Drawer>
    </>
  );
}
