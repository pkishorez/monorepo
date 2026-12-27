import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import { linkTo } from '../../../../../../../shared/index.ts';
import {
  appLine,
  computerLine,
  addableApps,
  allApps,
} from '../../../../../shared/index.ts';
import { AddApp, outcomeNotice } from '../../../view/shared/index.ts';
import type { ComputerShape } from '../shape.ts';
import { leftData } from '../shared/index.ts';
import { LeftData } from './left-data.tsx';
import { RemoveApp } from './remove-app.tsx';
import { RemoveComputer } from './remove-computer.tsx';

export function Body({
  root,
  props: { connections, computer, outcome },
  data,
  send,
}: ViewPropsOf<typeof ComputerShape>) {
  const { name, status, problem } = computer;
  const apps = allApps({ data }).flatMap((app) => {
    const here = computer.apps.find(({ id }) => id === app.id);
    return here === undefined ? [] : [{ ...app, state: here.state }];
  });
  const addable = addableApps({ data }, computer);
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
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Page
        notices={[
          outcomeNotice(outcome),
          news === null
            ? null
            : {
                id: 'news',
                content: (
                  <div className="mt-3 flex items-center gap-3 rounded-card bg-muted px-4 py-3 text-label">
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
            <HeaderTitle subtitle={computerLine(connections, computer)}>
              {name}
            </HeaderTitle>
          </Header>
        }
      >
        <ListSection title="Runs these Apps">
          {apps.length > 0 && (
            <div className="flex flex-col divide-y divide-border">
              {apps.map(({ id, name: app, state }) => (
                <div key={id}>
                  <SwitchRow
                    title={app}
                    caption={appLine(connections, computer, id) ?? undefined}
                    checked={state === 'Running'}
                    onCheckedChange={(on) =>
                      send({ _tag: 'AppTurned', app: id, on })
                    }
                  />
                  {state === 'Stopped' && (
                    <div className="pb-3">
                      <RemoveApp
                        name={app}
                        computer={name}
                        onRemove={() => send({ _tag: 'AppRemoved', app: id })}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {addable.length > 0 && (
            <List aria-label="More Apps">
              <AddApp
                line="It runs on this Computer, and gets a tab."
                apps={addable}
                coming={[]}
                onAdd={(app) => send({ _tag: 'AppAdded', app })}
              />
            </List>
          )}
        </ListSection>
        <LeftData
          computer={name}
          left={leftData({ data, connections, computer })}
          onDelete={(app) => send({ _tag: 'DeleteDataAsked', app })}
        />
        <div className="pt-8">
          {isStopped ? (
            <RemoveComputer
              name={name}
              onRemove={() => send({ _tag: 'RemoveAsked' })}
            />
          ) : (
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'StopAsked' })}
            >
              Stop this Computer
            </Button>
          )}
        </div>
      </Page>
    </div>
  );
}
