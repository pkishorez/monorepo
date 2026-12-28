import { useState } from 'react';
import type { ReactNode } from 'react';
import { List } from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { TitleDrawerUpdate } from '@kestack/web-platform/ui/blocks/title-drawer';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { cn } from '@kestack/web-platform/ui/foundations';
import { restartsLine } from '../../../../../shared/index.ts';
import type { AppRelease } from '../../../../../shared/index.ts';
import { AppIcon } from '../../../../../view/shared/index.ts';
import type { AppState } from '../shared/index.ts';
import { Tile } from './tile.tsx';

interface AppHere {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly description: string;
  readonly state: AppState | null;
  readonly release: AppRelease;
}

export function AppTiles({
  computer,
  isAway,
  apps,
  end,
  onOpen,
  onRemove,
  onCheck,
  onUpdate,
}: {
  readonly computer: string;
  readonly isAway: boolean;
  readonly apps: ReadonlyArray<AppHere>;
  readonly end: ReactNode;
  readonly onOpen: (app: string) => void;
  readonly onRemove: (app: string) => void;
  readonly onCheck: () => void;
  readonly onUpdate: (app: string) => void;
}) {
  const [pressed, setPressed] = useState<AppHere | null>(null);
  const [isOpen, setOpen] = useState(false);
  const app = apps.find(({ id }) => id === pressed?.id) ?? pressed;
  return (
    <>
      <ul
        aria-label={`Apps on ${computer}`}
        className="flex flex-wrap gap-x-3 gap-y-4"
      >
        {apps.map((one) => (
          <li key={one.id}>
            <Tile
              aria-label={`${one.name} on ${computer}`}
              aria-description={
                one.release.update === null
                  ? one.state?.line
                  : 'Update available'
              }
              icon={
                <>
                  <AppIcon icon={one.icon} />
                  {one.release.update !== null && (
                    <StatusDot
                      tone="ready"
                      className="absolute top-2 right-2"
                    />
                  )}
                </>
              }
              name={one.name}
              tone={isAway ? 'away' : 'app'}
              line={
                one.state !== null && (
                  <span
                    className={cn(
                      'truncate',
                      one.state.crash === null
                        ? 'text-muted-foreground'
                        : 'text-destructive',
                    )}
                  >
                    {one.state.line}
                  </span>
                )
              }
              onClick={() => {
                setPressed(one);
                setOpen(true);
              }}
            />
          </li>
        ))}
        {end}
      </ul>
      <Drawer open={isOpen} onOpenChange={setOpen}>
        {app !== null && (
          <OneApp
            app={app}
            computer={computer}
            onOpen={() => onOpen(app.id)}
            onRemove={() => onRemove(app.id)}
            onCheck={onCheck}
            onUpdate={() => onUpdate(app.id)}
          />
        )}
      </Drawer>
    </>
  );
}

function OneApp({
  app: { name, description, state, release },
  computer,
  onOpen,
  onRemove,
  onCheck,
  onUpdate,
}: {
  readonly app: AppHere;
  readonly computer: string;
  readonly onOpen: () => void;
  readonly onRemove: () => void;
  readonly onCheck: () => void;
  readonly onUpdate: () => void;
}) {
  const { update, releasedAt, check } = release;
  return (
    <DrawerContent>
      <DrawerTitle>{name}</DrawerTitle>
      <DrawerDescription>{description}</DrawerDescription>
      {typeof state?.crash === 'string' && (
        <p
          role="alert"
          className="pt-2 text-label text-pretty text-destructive"
        >
          It crashed: {state.crash}
        </p>
      )}
      <List aria-label={`About ${name}`} className="mt-2">
        <TitleDrawerUpdate
          releasedAt={releasedAt}
          update={update && { ...update, line: restartsLine(update) }}
          check={check ?? { isChecking: false, problem: null }}
          onCheck={onCheck}
          onUpdate={onUpdate}
        />
      </List>
      <DrawerActions>
        <DrawerClose render={<Button variant="quiet" />} onClick={onRemove}>
          Remove from {computer}
        </DrawerClose>
        <DrawerClose
          render={
            <Button variant={update === null ? 'primary' : 'secondary'} />
          }
          onClick={onOpen}
        >
          Open
        </DrawerClose>
      </DrawerActions>
    </DrawerContent>
  );
}
