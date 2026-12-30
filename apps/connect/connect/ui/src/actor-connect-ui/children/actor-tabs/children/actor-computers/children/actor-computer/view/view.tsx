import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Settle } from '@kestack/web-platform/ui/blocks/settle';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import {
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import { linkTo, reachOf } from '../../../../../../../shared/index.ts';
import {
  addableApps,
  allApps,
  appsOn,
  comingApps,
  computerStatus,
  updateOf,
} from '../../../../../shared/index.ts';
import type { Place } from '../../../../../shared/index.ts';
import { StatusLine } from '../../../view/shared/index.ts';
import type { ComputerShape } from '../shape.ts';
import { appState, isComputerShown, leftData } from '../shared/index.ts';
import { Apps, NoApps } from './apps.tsx';
import { AppsToAdd } from './apps-to-add.tsx';
import { ComputerRow } from './computer-row.tsx';
import { ThisComputer } from './this-computer.tsx';

type Shown = ViewPropsOf<typeof ComputerShape> & {
  readonly hasAgentWaiting: boolean;
  readonly agents: ReactNode;
  readonly appSettings: ReadonlyArray<ReactNode>;
  readonly addApp: ReactNode;
};

export function Body(self: Shown) {
  const { root, data, props, hasAgentWaiting, send } = self;
  const { computer, connections, updates, isAlone } = props;
  if (isAlone)
    return (
      <div {...root}>
        <Sections {...self} />
      </div>
    );
  const { computerId, name } = computer;
  const { tone, line } = computerStatus(connections, computer);
  const apps = appsOn({ data }, computer);
  const isShown = isComputerShown({ props });
  const hasUpdate = apps.some(({ id }) => updateOf(updates, id) !== null);
  const agentNews = hasAgentWaiting ? 'An agent needs you to sign in' : null;
  return (
    <div {...root} className="contents">
      <ComputerRow
        name={name}
        tone={tone}
        line={line}
        icons={apps.map(({ icon }) => icon)}
        isCurrent={isShown}
        news={hasUpdate ? 'Update available' : agentNews}
        onOpen={() =>
          send({ _tag: 'Went', to: { _tag: 'Computer', computerId } })
        }
      />
      <TrailNext
        onOpenChange={() => send({ _tag: 'Went', to: { _tag: 'Computers' } })}
      >
        {isShown && (
          <Trail>
            <TrailScreen name={name}>
              <Page
                header={
                  <Header>
                    <TrailBack label="Back to Computers" />
                    <HeaderTitle
                      subtitle={<StatusLine tone={tone} line={line} />}
                    >
                      {name}
                    </HeaderTitle>
                  </Header>
                }
              >
                <Sections {...self} />
              </Page>
            </TrailScreen>
          </Trail>
        )}
      </TrailNext>
    </div>
  );
}

function Sections({
  state,
  data,
  props: { connections, computer, updates, isAlone },
  agents,
  appSettings,
  addApp,
  send,
}: Shown) {
  const [isAdding, setAdding] = useState(false);
  const { computerId, name, problem } = computer;
  const link = linkTo(connections, computer);
  const isStopped = link === 'Stopped';
  const isHere = reachOf({ connections, computer }) !== null;
  const known = { data };
  const apps = appsOn(known, computer);
  const go = (to: Place) => send({ _tag: 'Went', to });
  return (
    <>
      <Settle>
        {problem !== null && !isStopped && (
          <p
            key="problem"
            role="alert"
            className="mt-4 rounded-card bg-card p-4 text-label text-pretty ring-(length:--hairline) ring-border"
          >
            {problem}
          </p>
        )}
        {apps.length === 0 ? (
          <NoApps
            key="no-apps"
            computer={name}
            icons={allApps(known).map(({ icon }) => icon)}
            isNext={isHere && isAlone}
            onAdd={() => setAdding(true)}
          />
        ) : (
          <Apps
            key="apps"
            computer={name}
            isAway={isStopped || link === 'Unreached'}
            apps={apps.map((app) => ({
              ...app,
              state: appState(connections, computer, app.id),
              update: updateOf(updates, app.id),
            }))}
            onAdd={() => setAdding(true)}
            onOpen={(app) => go({ _tag: 'OpenApp', app, thing: null })}
            onSettings={(app) => go({ _tag: 'AppSettings', computerId, app })}
            onUpdate={(app) => send({ _tag: 'UpdateAsked', app })}
            onRemove={(app) => send({ _tag: 'AppRemoved', app })}
          />
        )}
        <div key="agents">{agents}</div>
        <ThisComputer
          key="this-computer"
          computer={name}
          isStopped={isStopped}
          left={leftData({ data, connections, computer })}
          onStart={() => send({ _tag: 'StartAsked' })}
          onStop={() => send({ _tag: 'StopAsked' })}
          onRemove={() => send({ _tag: 'RemoveAsked' })}
          onDelete={(app) => send({ _tag: 'DeleteDataAsked', app })}
        />
      </Settle>
      <TrailNext onOpenChange={() => go({ _tag: 'Computer', computerId })}>
        {appSettings}
      </TrailNext>
      <AppsToAdd
        isOpen={isAdding}
        computer={name}
        apps={addableApps(known, computer)}
        coming={comingApps(known)}
        isHere={isHere}
        onOpenChange={setAdding}
        onFolder={() => send({ _tag: 'FolderAsked' })}
        onAdd={(app) => send({ _tag: 'AppAdded', app })}
      />
      <Dialog
        phone="top"
        open={state._tag === 'FindingFolder'}
        onOpenChange={(isOpen) => {
          if (!isOpen) send({ _tag: 'FolderDismissed' });
        }}
      >
        <DialogContent>{addApp}</DialogContent>
      </Dialog>
    </>
  );
}
