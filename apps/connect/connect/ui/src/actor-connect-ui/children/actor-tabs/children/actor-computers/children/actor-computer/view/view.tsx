import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import type { PageNotice } from '@kestack/web-platform/ui/blocks/page';
import { TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { linkTo } from '../../../../../../../shared/index.ts';
import {
  addableApps,
  appsOn,
  comingApps,
  computerProblem,
} from '../../../../../shared/index.ts';
import type { Outcome } from '../../../shared/index.ts';
import { laterLine, outcomeNotice } from '../../../view/shared/index.ts';
import type { ComputerShape } from '../shape.ts';
import { appState, leftData } from '../shared/index.ts';
import { AddApp } from './add-app.tsx';
import { AppTiles } from './app-tiles.tsx';
import { ComputerMenu } from './computer-menu.tsx';

const NOTICE_CLASS =
  'mt-3 flex min-h-14 items-center gap-3 rounded-card bg-muted py-2 pr-2 pl-4 text-label';

const removedNotice = (
  { removed, later }: Outcome,
  onUndo: (app: string) => void,
): PageNotice | null =>
  removed === null
    ? null
    : {
        id: 'removed',
        content: (
          <div className={NOTICE_CLASS}>
            <p role="status" className="flex-1 text-pretty">
              {removed.name} is removed. {later.length > 0 && laterLine(later)}
            </p>
            <Button
              variant="surface"
              size="sm"
              onClick={() => onUndo(removed.id)}
            >
              Undo
            </Button>
          </div>
        ),
      };

export function Body({
  root,
  props: { connections, computer, outcome, update },
  data,
  send,
}: ViewPropsOf<typeof ComputerShape>) {
  const { name, status, problem } = computer;
  const link = linkTo(connections, computer);
  const isStopped = link === 'Stopped';
  const news = isStopped
    ? 'You stopped this Computer. Nothing runs on it.'
    : (problem ??
      (status._tag === 'Offline'
        ? status.why
        : link === 'Unreached'
          ? 'It may be asleep or without internet. This page keeps trying.'
          : null));
  const add = (app: string) => send({ _tag: 'AppAdded', app });
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Page
        notices={[
          removedNotice(outcome, add) ?? outcomeNotice(outcome),
          news === null
            ? null
            : {
                id: 'news',
                content: (
                  <div className={NOTICE_CLASS}>
                    <p className="flex-1 text-pretty">{news}</p>
                    {isStopped && (
                      <Button
                        size="sm"
                        onClick={() => send({ _tag: 'StartAsked' })}
                      >
                        Start
                      </Button>
                    )}
                  </div>
                ),
              },
        ]}
        header={
          <Header>
            <TrailBack label="Back to Computers" />
            <HeaderTitle subtitle={computerProblem(connections, computer)}>
              {name}
            </HeaderTitle>
            <HeaderActions className="pr-2">
              <ComputerMenu
                computer={name}
                isStopped={isStopped}
                left={leftData({ data, connections, computer })}
                onStop={() => send({ _tag: 'StopAsked' })}
                onRemove={() => send({ _tag: 'RemoveAsked' })}
                onDelete={(app) => send({ _tag: 'DeleteDataAsked', app })}
              />
            </HeaderActions>
          </Header>
        }
      >
        <AppTiles
          computer={name}
          apps={appsOn({ data }, computer).map((app) => ({
            ...app,
            state: appState(connections, computer, app.id),
          }))}
          update={update}
          end={
            <AddApp
              apps={addableApps({ data }, computer)}
              coming={comingApps({ data })}
              onAdd={add}
            />
          }
          onOpen={(app) => send({ _tag: 'OpenAsked', app })}
          onRemove={(app) => send({ _tag: 'AppRemoved', app })}
          onUpdate={() => send({ _tag: 'UpdateAsked' })}
        />
      </Page>
    </div>
  );
}
