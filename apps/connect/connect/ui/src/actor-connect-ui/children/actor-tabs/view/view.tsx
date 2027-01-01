import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { MessageCircleIcon, MonitorSmartphoneIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { NotSaved } from '@kestack/web-platform/ui/blocks/saving';
import { StackOver } from '@kestack/web-platform/ui/blocks/stack';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  TabBar,
  TabBarGroup,
  TabBarItem,
} from '@kestack/web-platform/ui/blocks/tab-bar';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Pill } from '../../../view/shared/index.ts';
import type { TabsShape } from '../shape.ts';
import {
  addsSeen,
  CONNECT,
  failureMessage,
  isLoading,
  isReading,
  isUnknown,
  NEW_CHAT,
  notRestored,
  openNotSaved,
  savingsSeen,
  shownApp,
  shownChat,
  shownComputer,
  updateOf,
  waitingUpdates,
  yourApps,
} from '../shared/index.ts';
import type { Place } from '../shared/index.ts';
import { NoAssistant } from './no-assistant.tsx';
import { AppIcon, Composers, Savings } from './shared/index.ts';
import { RailTab, TabRail } from './tab-rail.tsx';
import { useCameFrom } from './use-came-from.ts';
import { useDocked } from './use-docked.ts';
import { useWide } from './use-wide.ts';

const BAR_CLASS =
  'transition-[translate,opacity,visibility] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity';

const FLOATING_CLASS = 'absolute inset-x-0 bottom-0 z-sticky';

const AWAY_CLASS =
  'pointer-events-none invisible translate-y-full duration-200 motion-reduce:translate-none motion-reduce:opacity-0';

const ABOVE_BAR_CLASS = 'not-keyboard-open:[--safe-bottom:0px]';

const UPDATE = 'Update available';

export function Body({
  fullScreen,
  hasQuestion,
  hasSignInWaiting,
  computers,
  assistant,
  composers,
  openApps,
  ...self
}: ViewPropsOf<typeof TabsShape> & {
  readonly fullScreen: ReadonlyArray<string | null>;
  readonly hasQuestion: boolean;
  readonly hasSignInWaiting: boolean;
  readonly computers: ReactNode;
  readonly assistant: ReadonlyArray<ReactNode>;
  readonly composers: ReadonlyArray<{
    readonly key: string;
    readonly isListening: boolean;
    readonly notSent: string;
    readonly view: ReactNode;
    readonly notices: ReactNode;
  }>;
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
  const isComing =
    model.at._tag === 'OpenApp' && shown === undefined && isLoading(self);
  const isAway =
    !isWide && shown !== undefined && fullScreen.includes(shown.id);
  const chatId = shownChat(self);
  const isCovered = !isWide && isAssistant && chatId !== null;
  const [over, setOver] = useState<HTMLElement | null>(null);
  const bar = useRef<HTMLElement>(null);
  const isDocked = useDocked(bar, isAway);
  const updates = waitingUpdates(self);
  const lost = notRestored(self);
  const go = (to: Place) => () => send({ _tag: 'Went', to });
  const signIn = hasSignInWaiting ? 'An agent needs you to sign in' : null;
  const computersNews = updateOf(updates, CONNECT) === null ? signIn : UPDATE;
  const tabs = [
    {
      id: 'computers',
      name: 'Computers',
      icon: <MonitorSmartphoneIcon aria-hidden />,
      isCurrent: shown === undefined && !isAssistant && !isComing,
      news: computersNews,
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
        chatId: isAssistant ? null : chatId,
        drawer: null,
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
  const cameFrom = useCameFrom(tabs.findIndex(({ isCurrent }) => isCurrent));
  const pill = (
    <Pill
      isHere={(talk) => isAssistant && talk.chatId === chatId}
      onOpen={(talk) =>
        go({
          _tag: 'Assistant',
          computerId:
            talk.chatId === null
              ? (shownComputer(self)?.computerId ?? null)
              : talk.computerId,
          chatId: talk.chatId,
          drawer: null,
        })()
      }
    />
  );
  return (
    <Savings
      savings={savingsSeen(self)}
      adds={addsSeen(self)}
      onWhy={(changeId, name) => send({ _tag: 'WhyOpened', changeId, name })}
    >
      <div
        {...root}
        data-composing={isAssistant || undefined}
        className="relative flex h-full flex-col-reverse overflow-clip md:flex-row"
      >
        {isWide ? (
          <TabRail>
            {tabs.map(({ id, ...tab }) => (
              <RailTab key={id} {...tab} />
            ))}
          </TabRail>
        ) : (
          <TabBar
            ref={bar}
            aria-label="Connect"
            inert={isCovered}
            className={cn(
              BAR_CLASS,
              !isDocked && FLOATING_CLASS,
              isAway && AWAY_CLASS,
            )}
          >
            <TabBarGroup className="h-14">
              {tabs.map(({ id, name, icon, isCurrent, news, onPress }) => (
                <TabBarItem
                  key={id}
                  className="w-16"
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
          </TabBar>
        )}
        <main
          className={cn(
            'relative min-h-0 min-w-0 flex-1',
            !isWide && isDocked && ABOVE_BAR_CLASS,
          )}
        >
          <Panel
            isShown={shown === undefined && !isAssistant && !isComing}
            cameFrom={cameFrom}
          >
            {computers}
          </Panel>
          <Panel isShown={isAssistant} cameFrom={cameFrom}>
            {assistant.length > 0 ? (
              <Composers
                shown={chatId}
                pill={pill}
                newChat={composers.find(({ key }) => key === NEW_CHAT) ?? null}
                chats={new Map(composers.map((one) => [one.key, one]))}
              >
                <StackOver element={over}>{assistant}</StackOver>
              </Composers>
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
            <Panel key={app} isShown={app === shown?.id} cameFrom={cameFrom}>
              {page}
            </Panel>
          ))}
          {!isAssistant && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,var(--safe-bottom))] z-sticky">
              {pill}
            </div>
          )}
        </main>
        {!isWide && <div ref={setOver} hidden={!isAssistant} />}
        {composers.map(({ notices }) => notices)}
        <NotSaved
          change={openNotSaved(self)}
          onClose={() => send({ _tag: 'WhyClosed' })}
          onDiscard={() => send({ _tag: 'DiscardAsked' })}
          onRetry={() => send({ _tag: 'TryAgainAsked' })}
        />
        <ToastNotice
          type="error"
          about={lost?.changeId ?? null}
          title={lost === null ? null : `“${lost.name}” didn’t come back.`}
          action={{
            label: 'See why',
            onAction: () => {
              if (lost !== null) send({ _tag: 'WhyOpened', ...lost });
            },
          }}
          onGone={() => {
            if (lost !== null)
              send({ _tag: 'RefusalGone', changeId: lost.changeId });
          }}
        />
      </div>
    </Savings>
  );
}

const COMES_CLASS =
  'transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] starting:opacity-0';

const COMES_FROM_CLASS = {
  before: `${COMES_CLASS} motion-safe:starting:-translate-x-7`,
  after: `${COMES_CLASS} motion-safe:starting:translate-x-7`,
} as const;

function Panel({
  isShown,
  cameFrom,
  children,
}: {
  readonly isShown: boolean;
  readonly cameFrom: 'before' | 'after' | null;
  readonly children: ReactNode;
}) {
  return (
    <div
      hidden={!isShown}
      className={cn(
        'absolute inset-0 flex flex-col [&[hidden]]:hidden',
        cameFrom !== null && COMES_FROM_CLASS[cameFrom],
      )}
    >
      {children}
    </div>
  );
}
