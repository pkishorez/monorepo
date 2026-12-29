import type { ReactNode } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  computersSeen,
  linkTo,
  reachOf,
} from '../../../../../../../shared/index.ts';
import {
  addableApps,
  appsOn,
  comingApps,
  computerStatus,
  releaseOf,
} from '../../../../../shared/index.ts';
import type { ComputerShape } from '../shape.ts';
import { appState, isBuilt, leftData } from '../shared/index.ts';
import { AddApp } from './add-app.tsx';
import { AppTiles } from './app-tiles.tsx';
import { ComputerMenu } from './computer-menu.tsx';

export function Body({
  root,
  state,
  addLocalApp,
  props: { connections, computer, updates },
  data,
  send,
}: ViewPropsOf<typeof ComputerShape> & { readonly addLocalApp: ReactNode }) {
  const { name, problem } = computer;
  const link = linkTo(connections, computer);
  const isStopped = link === 'Stopped';
  const isHere = reachOf({ connections, computer }) !== null;
  const { tone, line } = computerStatus(connections, computer);
  const isWell = tone === 'ready';
  const apps = appsOn({ data }, computer);
  const addApp = (
    <AddApp
      computer={name}
      apps={addableApps({ data }, computer)}
      coming={comingApps({ data })}
      isHere={isHere}
      asButton={apps.length === 0}
      isNext={isHere && computersSeen({ data }).length === 1}
      onFolder={() => send({ _tag: 'FolderAsked' })}
      onAdd={(app) => send({ _tag: 'AppAdded', app })}
    />
  );
  return (
    <section
      {...root}
      aria-label={name}
      className="flex flex-col gap-3 rounded-card bg-card p-4 pt-2 ring-(length:--hairline) ring-border"
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="flex">
            <Pressable
              className="-mx-2 flex min-h-11 min-w-0 items-center gap-1 rounded-control px-2 text-lede font-semibold hover:bg-foreground/5 focus-visible:-outline-offset-2 pointer-fine:min-h-9"
              onClick={() => send({ _tag: 'PageAsked' })}
            >
              <span className="truncate">{name}</span>
              {isWell && <StatusDot tone={tone} className="mx-1" />}
              <ChevronRightIcon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Pressable>
          </h2>
          <p
            role="status"
            className={cn(
              'flex items-center gap-1.5 text-caption text-muted-foreground',
              isWell && 'sr-only',
            )}
          >
            {!isWell && <StatusDot tone={tone} />}
            {line}
          </p>
        </div>
        {isStopped && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => send({ _tag: 'StartAsked' })}
          >
            Start
          </Button>
        )}
        <ComputerMenu
          computer={name}
          isStopped={isStopped}
          left={leftData({ data, connections, computer })}
          onStop={() => send({ _tag: 'StopAsked' })}
          onRemove={() => send({ _tag: 'RemoveAsked' })}
          onDelete={(app) => send({ _tag: 'DeleteDataAsked', app })}
        />
      </div>
      {problem !== null && !isStopped && (
        <p className="text-label text-pretty text-muted-foreground">
          {problem}
        </p>
      )}
      {apps.length === 0 && (
        <p className="text-label text-pretty text-muted-foreground">
          No Apps here yet. One runs on this Computer, and gets a tab.
        </p>
      )}
      <AppTiles
        computer={name}
        isAway={isStopped || link === 'Unreached'}
        apps={apps.map((app) => ({
          ...app,
          isBuilt: isBuilt(connections, computer, app.id),
          state: appState(connections, computer, app.id),
          release: releaseOf({ data }, connections, updates, app.id),
        }))}
        end={addApp}
        onOpen={(app) => send({ _tag: 'OpenAsked', app })}
        onRemove={(app) => send({ _tag: 'AppRemoved', app })}
        onCheck={() => send({ _tag: 'CheckAsked' })}
        onUpdate={(app) => send({ _tag: 'UpdateAsked', app })}
        onReload={(app) => send({ _tag: 'ReloadAsked', app })}
        onStopBuild={(app) => send({ _tag: 'StopBuildAsked', app })}
      />
      <Dialog
        phone="top"
        open={state._tag === 'FindingFolder'}
        onOpenChange={(isOpen) => {
          if (!isOpen) send({ _tag: 'FolderDismissed' });
        }}
      >
        <DialogContent>{addLocalApp}</DialogContent>
      </Dialog>
    </section>
  );
}
