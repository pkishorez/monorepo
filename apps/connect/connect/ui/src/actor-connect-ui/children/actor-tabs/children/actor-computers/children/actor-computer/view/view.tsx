import type { ReactNode } from 'react';
import { ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import { linkTo, reachOf } from '../../../../../../../shared/index.ts';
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
  return (
    <section {...root} aria-label={name} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <h2 className="-mx-2 min-w-0">
            <button
              type="button"
              className="flex min-h-11 max-w-full items-center gap-1 rounded-control px-2 text-lede font-semibold transition-colors duration-150 ease-out outline-none hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-foreground/8 pointer-fine:min-h-9"
              onClick={() => send({ _tag: 'PageAsked' })}
            >
              <span className="truncate">{name}</span>
              <ChevronRightIcon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            </button>
          </h2>
          <p
            role="status"
            className="flex shrink-0 items-center gap-1.5 text-caption text-muted-foreground"
          >
            <StatusDot tone={tone} />
            {tone === 'ready' ? <span className="sr-only">{line}</span> : line}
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
      <AppTiles
        computer={name}
        isAway={isStopped || link === 'Unreached'}
        apps={appsOn({ data }, computer).map((app) => ({
          ...app,
          isBuilt: isBuilt(connections, computer, app.id),
          state: appState(connections, computer, app.id),
          release: releaseOf({ data }, connections, updates, app.id),
        }))}
        end={
          <AddApp
            computer={name}
            apps={addableApps({ data }, computer)}
            coming={comingApps({ data })}
            isHere={isHere}
            onFolder={() => send({ _tag: 'FolderAsked' })}
            onAdd={(app) => send({ _tag: 'AppAdded', app })}
          />
        }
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
