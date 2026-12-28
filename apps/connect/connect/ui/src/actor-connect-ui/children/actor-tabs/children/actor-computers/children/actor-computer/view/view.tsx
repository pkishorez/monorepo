import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import { linkTo } from '../../../../../../../shared/index.ts';
import {
  addableApps,
  appsOn,
  comingApps,
  computerStatus,
  releaseOf,
} from '../../../../../shared/index.ts';
import type { ComputerShape } from '../shape.ts';
import { appState, leftData } from '../shared/index.ts';
import { AddApp } from './add-app.tsx';
import { AppTiles } from './app-tiles.tsx';
import { ComputerMenu } from './computer-menu.tsx';

export function Body({
  root,
  props: { connections, computer, updates },
  data,
  send,
}: ViewPropsOf<typeof ComputerShape>) {
  const { name, problem } = computer;
  const link = linkTo(connections, computer);
  const isStopped = link === 'Stopped';
  const { tone, line } = computerStatus(connections, computer);
  return (
    <section {...root} aria-label={name} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <h2 className="truncate text-lede font-semibold">{name}</h2>
          <p
            role="status"
            className="flex shrink-0 items-center gap-1.5 text-caption text-muted-foreground"
          >
            <StatusDot tone={tone} />
            {tone === 'ready' ? <span className="sr-only">{line}</span> : line}
          </p>
        </div>
        {isStopped && (
          <Button size="sm" onClick={() => send({ _tag: 'StartAsked' })}>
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
          state: appState(connections, computer, app.id),
          release: releaseOf({ data }, updates, app.id),
        }))}
        end={
          <AddApp
            computer={name}
            apps={addableApps({ data }, computer)}
            coming={comingApps({ data })}
            onAdd={(app) => send({ _tag: 'AppAdded', app })}
          />
        }
        onOpen={(app) => send({ _tag: 'OpenAsked', app })}
        onRemove={(app) => send({ _tag: 'AppRemoved', app })}
        onCheck={() => send({ _tag: 'CheckAsked' })}
        onUpdate={(app) => send({ _tag: 'UpdateAsked', app })}
      />
    </section>
  );
}
