import { useState } from 'react';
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
import { reachOf } from '../../../../../../../shared/index.ts';
import { howLine, modelName } from '../../../../../shared/index.ts';
import type { ModelPickerShape } from '../shape.ts';
import {
  favouritesShown,
  isFavourite,
  noAgentSaid,
  settingsFor,
} from '../shared/index.ts';
import { AgentSetup } from './agent-setup.tsx';
import { ComputerMenu } from './computer-menu.tsx';
import { Favourites } from './favourites.tsx';
import { AgentMark } from '../../../view/shared/index.ts';

type Self = ViewPropsOf<typeof ModelPickerShape>;

const FAVOURITES = 'favourites';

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
        <DrawerContent hasClose={false}>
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
  const { computer, computers, connections, agents, agent, isNew } = props;
  const { computerId } = computer;
  const isKept = isFavourite(self);
  const shown = isNew || agent === null ? agents : [agent];
  const [tab, setTab] = useState(
    isKept || agent === null ? FAVOURITES : agent.agentId,
  );
  const now = shown.some(({ agentId }) => agentId === tab)
    ? tab
    : tab === FAVOURITES || agent === null
      ? FAVOURITES
      : agent.agentId;
  return (
    <>
      <div className="flex items-center gap-3.5">
        {agent !== null && (
          <AgentMark kind={agent.kind} name={agent.name} size="large" />
        )}
        <Now {...self} />
        {props.settings !== null && agent !== null && (
          <Button
            variant="ghost"
            size="icon"
            flush="end"
            haptic="light"
            aria-pressed={isKept}
            aria-label={
              isKept ? 'Remove from Favourites' : 'Keep in Favourites'
            }
            className={cn(
              'text-muted-foreground [&_svg]:size-5',
              isKept && 'text-star hover:text-star [&_svg]:fill-current',
            )}
            onClick={() => send({ _tag: 'FavouriteSwitched', isOn: !isKept })}
          >
            <StarIcon aria-hidden />
          </Button>
        )}
      </div>
      <Tabs
        fill
        value={now}
        onValueChange={(next) => setTab(String(next))}
        className="-mx-5 h-[min(27.5rem,58dvh)] flex-none gap-0"
      >
        <TabsList look="line" aria-label="What to choose from" className="px-5">
          <TabsTab value={FAVOURITES}>Favourites</TabsTab>
          {shown.map(({ agentId, name }) => (
            <TabsTab key={agentId} value={agentId}>
              {shown.length > 1 ? name : 'Models'}
            </TabsTab>
          ))}
        </TabsList>
        <TabsPanels>
          <TabsPanel value={FAVOURITES} className={PANEL_CLASS}>
            <Favourites
              favourites={favouritesShown(self)}
              onPick={(setup) => send({ _tag: 'SetupPicked', ...setup })}
            />
          </TabsPanel>
          {shown.map((one) => (
            <TabsPanel
              key={one.agentId}
              value={one.agentId}
              className={PANEL_CLASS}
            >
              <AgentSetup
                agent={one}
                settings={settingsFor(props, one)}
                isChosen={one.agentId === agent?.agentId}
                isOff={!isNew && reachOf(props) === null}
                onSettings={(settings) =>
                  send({
                    _tag: 'SetupPicked',
                    computerId,
                    agentId: one.agentId,
                    settings,
                  })
                }
              />
            </TabsPanel>
          ))}
        </TabsPanels>
      </Tabs>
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
  const none = noAgentSaid(props);
  const title =
    agent === null ? none.title : modelName(agent, settings?.model ?? null);
  const how =
    agent === null || settings === null ? '' : howLine(agent, settings);
  return (
    <div className="min-w-0 flex-1">
      <DrawerTitle className="truncate py-0 pr-0 text-title">
        {title}
      </DrawerTitle>
      <DrawerDescription className="truncate text-label font-normal">
        {agent === null
          ? none.about
          : [agent.name, how].filter((part) => part !== '').join(' · ')}
      </DrawerDescription>
    </div>
  );
}
