import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  BuildReport,
  BuildTime,
} from '@kestack/web-platform/ui/blocks/build-report';
import { List } from '@kestack/web-platform/ui/blocks/list';
import {
  TitleDrawerFact,
  TitleDrawerUpdate,
} from '@kestack/web-platform/ui/blocks/title-drawer';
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
  readonly isBuilt: boolean;
  readonly state: AppState | null;
  readonly release: AppRelease;
}

export function AppTiles({
  computer,
  isAway,
  isHere,
  apps,
  end,
  onOpen,
  onRemove,
  onCheck,
  onUpdate,
  onReload,
  onStopBuild,
}: {
  readonly computer: string;
  readonly isAway: boolean;
  readonly isHere: boolean;
  readonly apps: ReadonlyArray<AppHere>;
  readonly end: ReactNode;
  readonly onOpen: (app: string) => void;
  readonly onRemove: (app: string) => void;
  readonly onCheck: () => void;
  readonly onUpdate: (app: string) => void;
  readonly onReload: (app: string) => void;
  readonly onStopBuild: (app: string) => void;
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
              icon={<AppIcon icon={one.icon} />}
              name={one.name}
              tone={isAway ? 'away' : 'app'}
              line={
                one.state !== null && (
                  <span
                    className={cn(
                      'truncate',
                      one.state.isWrong
                        ? 'text-destructive'
                        : 'text-muted-foreground',
                    )}
                  >
                    {one.state.line}
                    {one.state.buildingSince !== null && (
                      <>
                        {' '}
                        <BuildTime since={one.state.buildingSince} />
                      </>
                    )}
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
            isHere={isHere}
            onOpen={() => onOpen(app.id)}
            onRemove={() => onRemove(app.id)}
            onCheck={onCheck}
            onUpdate={() => onUpdate(app.id)}
            onReload={() => onReload(app.id)}
            onStopBuild={() => onStopBuild(app.id)}
          />
        )}
      </Drawer>
    </>
  );
}

function OneApp({
  app: { name, description, state, release, isBuilt },
  computer,
  isHere,
  onOpen,
  onRemove,
  onCheck,
  onUpdate,
  onReload,
  onStopBuild,
}: {
  readonly app: AppHere;
  readonly computer: string;
  readonly isHere: boolean;
  readonly onOpen: () => void;
  readonly onRemove: () => void;
  readonly onCheck: () => void;
  readonly onUpdate: () => void;
  readonly onReload: () => void;
  readonly onStopBuild: () => void;
}) {
  const { update, releasedAt, check, local } = release;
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
      {local !== undefined && (
        <BuildReport
          building={local.building}
          problem={local.problem}
          history={local.history}
          isBuilt={isBuilt}
          away={isHere ? null : `${computer} is away`}
          onReload={onReload}
          onStop={onStopBuild}
        />
      )}
      <List aria-label={`About ${name}`} className="mt-2">
        {local === undefined ? (
          <TitleDrawerUpdate
            releasedAt={releasedAt}
            update={update && { ...update, line: restartsLine(update) }}
            check={check ?? { isChecking: false, problem: null }}
            onCheck={onCheck}
            onUpdate={onUpdate}
          />
        ) : (
          <>
            <TitleDrawerFact name="Folder">{local.folder}</TitleDrawerFact>
            {local.buildsWith !== null && (
              <TitleDrawerFact name="Builds with">
                {local.buildsWith}
              </TitleDrawerFact>
            )}
          </>
        )}
      </List>
      <DrawerActions>
        <DrawerClose render={<Button variant="quiet" />} onClick={onRemove}>
          Remove from {computer}
        </DrawerClose>
        <DrawerClose render={<Button />} onClick={onOpen}>
          Open
        </DrawerClose>
      </DrawerActions>
    </DrawerContent>
  );
}
