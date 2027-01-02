import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { cn } from '@kestack/web-platform/ui/foundations';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../../../replica/index.ts';
import { FAVOURITES, withModel } from '../../../../../shared/index.ts';
import { How, ModelTabs } from '../../../../../view/shared/index.ts';
import type { ModelPickerShape } from '../shape.ts';
import {
  agentsShown,
  appsOnLine,
  favouritesShown,
  modelChosen,
  mostRows,
  noAccountSaid,
  tabNow,
} from '../shared/index.ts';
import { AppsPage, AppsRow } from './apps.tsx';
import { AccountModels } from './account-models.tsx';
import { ComputerMenu } from './computer-menu.tsx';

const AS_IT_COMES = { model: null, effort: null, speed: null };

type Self = ViewPropsOf<typeof ModelPickerShape> & {
  readonly favourites: ReactNode;
};

export function Body(self: Self) {
  const { root, props, model, send } = self;
  return (
    <div {...root} className="contents">
      <Drawer
        open={props.drawer !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) send({ _tag: 'Closed' });
        }}
      >
        <DrawerContent hasClose={false} finalFocus="[data-opens=model]">
          <Choosing {...self} />
        </DrawerContent>
      </Drawer>
      <ToastNotice
        type="error"
        title={
          model.refused === null ? null : `That didn’t work: ${model.refused}`
        }
        onGone={() => send({ _tag: 'NoticeGone' })}
      />
    </div>
  );
}

function Choosing(self: Self) {
  const { props, send } = self;
  const { computer, computers, connections, agent, settings, isNew } = props;
  const { apps, without } = props;
  const row = useRef<HTMLButtonElement>(null);
  const [drawer, setDrawer] = useState(props.drawer);
  if (props.drawer !== null && props.drawer !== drawer) setDrawer(props.drawer);
  const isOnApps = drawer === 'Apps' && apps.length > 0;
  const { computerId } = computer;
  const shown = agentsShown(props);
  const favourites = favouritesShown(self);
  const chosen = modelChosen(props);
  const tab = tabNow(self);
  const hasComputer =
    !isOnApps && isNew && (tab !== FAVOURITES || shown.length === 0);
  const none = agent === null && !isOnApps ? noAccountSaid(props) : null;
  const pick = (one: AgentSeen, picked: ChatSettings) =>
    send({
      _tag: 'SetupPicked',
      computerId,
      agentId: one.agentId,
      settings: picked,
    });
  return (
    <>
      <DrawerTitle className={none === null ? 'sr-only' : ''}>
        {none?.title ?? (isOnApps ? 'Apps' : 'Model')}
      </DrawerTitle>
      {none !== null && <DrawerDescription>{none.about}</DrawerDescription>}
      <div className="relative -mx-5 flex shrink-0 flex-col overflow-x-clip px-5">
        <div
          inert={isOnApps}
          className={cn(
            'flex flex-col gap-4 transition-opacity duration-200 ease-out',
            isOnApps && 'opacity-0',
          )}
        >
          <ModelTabs
            fill
            tab={tab}
            agents={shown}
            onTab={(tab) => send({ _tag: 'TabPicked', tab })}
            className="-mx-5 flex-none gap-0 border-b-(length:--hairline) border-border"
            listClassName="mx-5 mb-2 max-w-[calc(100%-2.5rem)] self-start"
            panelClassName="px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{
              height: `min(var(--spacing-row) * ${mostRows(self)} + 4rem, 44dvh)`,
            }}
            favourites={
              <>
                {self.favourites}
                <p className="hidden py-3 text-label font-normal text-pretty text-muted-foreground only:block">
                  Star the models you use most, and they show here.
                </p>
              </>
            }
            modelsOf={(one) => (
              <AccountModels
                computerId={computerId}
                agent={one}
                chosen={one.agentId === agent?.agentId ? chosen : null}
                favourites={favourites}
                onPick={(model) =>
                  pick(
                    one,
                    withModel(
                      one,
                      one.agentId === agent?.agentId && settings !== null
                        ? settings
                        : AS_IT_COMES,
                      model,
                    ),
                  )
                }
                onStar={(model, isOn) =>
                  send({
                    _tag: 'FavouriteSwitched',
                    agentId: one.agentId,
                    model,
                    isOn,
                  })
                }
                onSetUp={() =>
                  send({
                    _tag: 'Went',
                    to: { _tag: 'Agent', computerId, agent: one.agentId },
                  })
                }
              />
            )}
          />
          {agent !== null && settings !== null && (
            <How
              agent={agent}
              settings={settings}
              onSettings={(changed) => pick(agent, changed)}
            />
          )}
          {apps.length > 0 && (
            <AppsRow
              row={row}
              line={appsOnLine(props)}
              onOpen={() => send({ _tag: 'AppsOpened' })}
            />
          )}
        </div>
        {isOnApps && (
          <AppsPage
            row={row}
            apps={apps}
            without={without}
            onSwitch={(app, isOn) => send({ _tag: 'AppSwitched', app, isOn })}
            onBack={() => send({ _tag: 'AppsClosed' })}
          />
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        {hasComputer && (
          <ComputerMenu
            computer={computer}
            computers={computers}
            connections={connections}
            onChoose={(picked) =>
              send({
                _tag: 'Went',
                to: {
                  _tag: 'Assistant',
                  computerId: picked,
                  chatId: null,
                  drawer: 'Model',
                },
              })
            }
            onConnect={() => send({ _tag: 'Went', to: { _tag: 'Computers' } })}
          />
        )}
        <DrawerClose
          render={
            <Button
              variant="secondary"
              haptic="light"
              className={cn('h-11 px-8', !hasComputer && 'flex-1')}
            />
          }
        >
          Done
        </DrawerClose>
      </div>
    </>
  );
}
