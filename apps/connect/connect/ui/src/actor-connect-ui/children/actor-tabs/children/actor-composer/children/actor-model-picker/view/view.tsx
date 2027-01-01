import { StarIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { cn } from '@kestack/web-platform/ui/foundations';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../../shared/index.ts';
import { howLine, modelUsed, withModel } from '../../../../../shared/index.ts';
import { AccountMark, How } from '../../../../../view/shared/index.ts';
import type { ModelPickerShape } from '../shape.ts';
import {
  agentsShown,
  FAVOURITES,
  favouritesShown,
  modelChosen,
  noAccountSaid,
  tabNow,
} from '../shared/index.ts';
import { AccountModels } from './account-models.tsx';
import { ComputerMenu } from './computer-menu.tsx';
import { Favourites } from './favourites.tsx';

const AS_IT_COMES = { model: null, effort: null, speed: null };

type Self = ViewPropsOf<typeof ModelPickerShape>;

const PANEL_CLASS =
  'flex flex-col gap-3 [scrollbar-width:none] px-5 pt-3.5 pb-8 [mask-image:linear-gradient(black_calc(100%-2.5rem),transparent)] [&::-webkit-scrollbar]:hidden';

export function Body(self: Self) {
  const { root, props, model, send } = self;
  return (
    <div {...root} className="contents">
      <Drawer
        open={props.isOpen}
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
  const { computerId } = computer;
  const shown = agentsShown(props);
  const favourites = favouritesShown(self);
  const chosen = modelChosen(props);
  const isOff = !isNew && reachOf(props) === null;
  const pick = (one: AgentSeen, picked: ChatSettings) =>
    send({
      _tag: 'SetupPicked',
      computerId,
      agentId: one.agentId,
      settings: picked,
    });
  return (
    <>
      <div className="flex items-center gap-3.5">
        {agent !== null && (
          <AccountMark
            provider={agent.provider}
            name={agent.name}
            size="large"
          />
        )}
        <Now {...self} />
      </div>
      <Tabs
        fill
        value={tabNow(self)}
        onValueChange={(next) => send({ _tag: 'TabPicked', tab: String(next) })}
        className="-mx-5 h-[min(22rem,46dvh)] flex-none gap-0"
      >
        <TabsList look="line" aria-label="What to choose from" className="px-5">
          <TabsTab value={FAVOURITES} aria-label="Favourites">
            <StarIcon aria-hidden className="size-5" />
          </TabsTab>
          {shown.map(({ agentId, provider, name }) => (
            <TabsTab key={agentId} value={agentId} aria-label={name}>
              <AccountMark provider={provider} name={name} size="tiny" />
            </TabsTab>
          ))}
        </TabsList>
        <TabsPanels>
          <TabsPanel value={FAVOURITES} className={PANEL_CLASS}>
            <Favourites
              favourites={favourites}
              agent={agent}
              model={chosen}
              isOff={isOff}
              onPick={pick}
            />
          </TabsPanel>
          {shown.map((one) => (
            <TabsPanel
              key={one.agentId}
              value={one.agentId}
              className={PANEL_CLASS}
            >
              <AccountModels
                agent={one}
                chosen={one.agentId === agent?.agentId ? chosen : null}
                favourites={favourites}
                isOff={isOff}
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
            </TabsPanel>
          ))}
        </TabsPanels>
      </Tabs>
      {agent !== null && settings !== null && (
        <How
          agent={agent}
          settings={settings}
          isOff={isOff}
          onSettings={(changed) => pick(agent, changed)}
        />
      )}
      <div className="flex shrink-0 items-center gap-2.5">
        {isNew && (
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
              className={cn(
                'h-13 rounded-surface px-10 text-control',
                !isNew && 'flex-1',
              )}
            />
          }
        >
          Done
        </DrawerClose>
      </div>
    </>
  );
}

function Now({ props }: Self) {
  const { agent, settings } = props;
  const none = noAccountSaid(props);
  const how =
    agent === null || settings === null ? '' : howLine(agent, settings);
  return (
    <div className="min-w-0 flex-1">
      <DrawerTitle className="truncate py-0 pr-0 text-title">
        {agent === null ? none.title : modelUsed(agent, settings)}
      </DrawerTitle>
      <DrawerDescription className="truncate text-label font-normal">
        {agent === null
          ? none.about
          : [agent.name, how].filter((part) => part !== '').join(' · ')}
      </DrawerDescription>
    </div>
  );
}
