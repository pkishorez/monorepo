import { useRef } from 'react';
import type { ReactNode } from 'react';
import { MessageCircleIcon, MonitorSmartphoneIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  TabBar,
  TabBarGroup,
  TabBarItem,
} from '@kestack/web-platform/ui/blocks/tab-bar';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { TabsShape } from '../shape.ts';
import {
  CONNECT,
  failureMessage,
  isLoading,
  isReading,
  isUnknown,
  shownApp,
  shownChat,
  shownComputer,
  updateOf,
  waitingUpdates,
  yourApps,
} from '../shared/index.ts';
import type { Place } from '../shared/index.ts';
import { NoAssistant } from './no-assistant.tsx';
import { AppIcon } from './shared/index.ts';
import { RailTab, TabRail } from './tab-rail.tsx';
import { useDocked } from './use-docked.ts';
import { useWide } from './use-wide.ts';

const BAR_CLASS =
  'transition-[translate,opacity,visibility] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity';

const FLOATING_CLASS = 'absolute inset-x-0 bottom-0 z-sticky';

const AWAY_CLASS =
  'pointer-events-none invisible translate-y-full duration-200 motion-reduce:translate-none motion-reduce:opacity-0';

const UPDATE = 'Update available';

const EMPTY_LINE = 'Your Apps go here';

export function Body({
  fullScreen,
  hasQuestion,
  computers,
  assistant,
  openApps,
  ...self
}: ViewPropsOf<typeof TabsShape> & {
  readonly fullScreen: ReadonlyArray<string | null>;
  readonly hasQuestion: boolean;
  readonly computers: ReactNode;
  readonly assistant: ReadonlyArray<ReactNode>;
  readonly openApps: ReadonlyArray<{
    readonly app: string;
    readonly page: ReactNode;
  }>;
}) {
  const { root, model, data, send } = self;
  const isWide = useWide();
  const apps = yourApps({ data });
  const shown = apps.find(({ id }) => id === shownApp(model));
  const isAssistant = model.at._tag === 'Assistant';
  const isAway =
    !isWide &&
    (isAssistant
      ? shownChat(self) !== null
      : shown !== undefined && fullScreen.includes(shown.id));
  const bar = useRef<HTMLElement>(null);
  const isDocked = useDocked(bar, isAway);
  const isEmpty = apps.length === 0 && !isLoading({ data });
  const updates = waitingUpdates(self);
  const go = (to: Place) => () => send({ _tag: 'Went', to });
  const tabs = [
    {
      id: 'computers',
      name: 'Computers',
      icon: <MonitorSmartphoneIcon aria-hidden />,
      isCurrent: shown === undefined && !isAssistant,
      news: updateOf(updates, CONNECT) === null ? null : UPDATE,
      onPress: go({ _tag: 'Computers' }),
    },
    {
      id: 'assistant',
      name: 'Assistant',
      icon: <MessageCircleIcon aria-hidden />,
      isCurrent: isAssistant,
      news: hasQuestion ? 'Waiting for your answer' : null,
      onPress: go({
        _tag: 'Assistant',
        computerId: shownComputer(self)?.computerId ?? null,
        chatId: isAssistant ? null : shownChat(self),
      }),
    },
    ...apps.map((app) => ({
      id: `app/${app.id}`,
      name: app.name,
      icon: <AppIcon icon={app.icon} />,
      isCurrent: app.id === shown?.id,
      news: updateOf(updates, app.id) === null ? null : UPDATE,
      onPress: go({ _tag: 'OpenApp', app: app.id, thing: null }),
    })),
  ];
  return (
    <div
      {...root}
      className={cn(
        'relative flex h-full flex-col-reverse overflow-clip md:flex-row',
        isLoading({ data }) && 'animate-shown-late',
      )}
    >
      {isWide ? (
        <TabRail>
          {tabs.map(({ id, ...tab }) => (
            <RailTab key={id} {...tab} />
          ))}
          {isEmpty && (
            <span className="px-1 pt-2 text-center text-caption text-muted-foreground">
              {EMPTY_LINE}
            </span>
          )}
        </TabRail>
      ) : (
        <TabBar
          ref={bar}
          aria-label="Connect"
          className={cn(
            BAR_CLASS,
            !isDocked && FLOATING_CLASS,
            isAway && AWAY_CLASS,
          )}
        >
          <TabBarGroup className={isEmpty ? 'mr-0' : undefined}>
            {tabs.map(({ id, name, icon, isCurrent, news, onPress }) => (
              <TabBarItem
                key={id}
                aria-label={name}
                aria-description={news ?? undefined}
                current={isCurrent}
                badge={news !== null && <StatusDot tone="waiting" />}
                onClick={onPress}
              >
                {icon}
              </TabBarItem>
            ))}
          </TabBarGroup>
          {isEmpty && (
            <span className="min-w-0 flex-1 text-caption text-muted-foreground">
              {EMPTY_LINE}
            </span>
          )}
        </TabBar>
      )}
      <main className="relative min-h-0 min-w-0 flex-1">
        <Panel isShown={shown === undefined && !isAssistant}>{computers}</Panel>
        <Panel isShown={isAssistant}>
          {assistant.length > 0 ? (
            assistant
          ) : (
            <NoAssistant
              isLoading={isLoading({ data })}
              failure={isUnknown({ data }) ? failureMessage({ data }) : null}
              isReading={isReading({ data })}
              onReload={() => send({ _tag: 'ReloadAsked' })}
              onConnect={go({ _tag: 'Computers' })}
            />
          )}
        </Panel>
        {openApps.map(({ app, page }) => (
          <Panel key={app} isShown={app === shown?.id}>
            {page}
          </Panel>
        ))}
      </main>
    </div>
  );
}

function Panel({
  isShown,
  children,
}: {
  readonly isShown: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div
      hidden={!isShown}
      className="absolute inset-0 flex flex-col [&[hidden]]:hidden"
    >
      {children}
    </div>
  );
}
