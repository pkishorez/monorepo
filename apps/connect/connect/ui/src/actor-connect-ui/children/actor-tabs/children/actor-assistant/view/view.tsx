import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import type { ChatSeen } from '../../../../../../replica/index.ts';
import { awayLine, linkTo, reachOf } from '../../../../../shared/index.ts';
import { Rename } from '../../../view/shared/index.ts';
import type { AssistantPlace } from '../../../shared/index.ts';
import type { AssistantShape } from '../shape.ts';
import {
  agentForNew,
  agentOf,
  agentsSeen,
  chatsRead,
  chatsSeen,
  memoriesSeen,
  removedLine,
  schedulesSeen,
} from '../shared/index.ts';
import { ChatRows } from './chat-rows.tsx';
import { ComputerSwitcher } from './computer-switcher.tsx';
import { MemoryRows } from './memory-rows.tsx';
import { NewChat } from './new-chat.tsx';
import { NewMemory } from './new-memory.tsx';
import { ScheduledRows } from './scheduled-rows.tsx';
import { LoadingRows, Unsent } from './shared/index.ts';

const TABS = [
  { id: 'chats', name: 'Chats' },
  { id: 'scheduled', name: 'Scheduled' },
  { id: 'memory', name: 'Memory' },
] as const;

const LINE_CLASS = 'pt-2 text-body text-pretty text-muted-foreground';

export function Body({
  chat,
  ...self
}: ViewPropsOf<typeof AssistantShape> & {
  readonly chat: ReadonlyArray<ReactNode>;
}) {
  const { root, model, props, send } = self;
  const { computer, computers, connections, isPrimary, chatId } = props;
  const { computerId, name } = computer;
  const [naming, setNaming] = useState<ChatSeen | null>(null);
  const [isNaming, setIsNaming] = useState(false);
  const chats = chatsSeen(self);
  const schedules =
    schedulesSeen(self)?.filter(({ state }) => state !== 'Done') ?? null;
  const memories = memoriesSeen(self);
  const { removed } = model;
  const isPending = chatsRead(self)._tag === 'Pending';
  const hasTabs =
    !isPending &&
    [chats, schedules, memories].some((all) => (all?.length ?? 0) > 0);
  const shown = hasTabs ? props.tab : 'chats';
  const isHere = reachOf(props) !== null;
  const away =
    linkTo(connections, computer) === 'Connecting'
      ? null
      : awayLine(connections, computer);
  const go = (to: Partial<Omit<typeof AssistantPlace.Type, '_tag'>>) =>
    send({
      _tag: 'Went',
      to: { _tag: 'Assistant', computerId, tab: shown, chatId: null, ...to },
    });
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail align="center">
        <TrailScreen name="Assistant">
          <Page
            header={
              <Header>
                <ComputerSwitcher
                  computer={computer}
                  computers={computers}
                  connections={connections}
                  isPrimary={isPrimary}
                  onChoose={(picked) => go({ computerId: picked })}
                  onMakePrimary={() => send({ _tag: 'PrimaryAsked' })}
                />
              </Header>
            }
            dock={
              <>
                <Unsent
                  prompts={model.unsent.filter(
                    (one) =>
                      !chats.some((known) => known.chatId === one.chatId),
                  )}
                  isOff={!isHere}
                  onRetry={(promptId) => send({ _tag: 'RetryAsked', promptId })}
                  onDrop={(promptId) => send({ _tag: 'DropAsked', promptId })}
                />
                {shown === 'memory' ? (
                  <NewMemory
                    away={away}
                    isHere={isHere}
                    onRemember={(memory) =>
                      send({ _tag: 'RememberAsked', ...memory })
                    }
                  />
                ) : (
                  <NewChat
                    computer={name}
                    placeholder={
                      shown === 'scheduled'
                        ? 'What should I do, and when?'
                        : 'Ask anything…'
                    }
                    away={away}
                    isHere={isHere}
                    agents={agentsSeen(self)}
                    agent={agentForNew(self)}
                    apps={props.apps}
                    without={model.without}
                    onApp={(app, isOn) =>
                      send({ _tag: 'AppSwitched', app, isOn })
                    }
                    onAgent={(agentId) =>
                      send({ _tag: 'AgentChosen', agentId })
                    }
                    onSetUp={(agent) =>
                      send({
                        _tag: 'Went',
                        to:
                          agent === null
                            ? { _tag: 'Computer', computerId }
                            : { _tag: 'Agent', computerId, agent },
                      })
                    }
                    onStart={(asked) => send({ _tag: 'StartAsked', ...asked })}
                  />
                )}
              </>
            }
          >
            {isPending && isHere && <LoadingRows />}
            {isPending && !isHere && away !== null && (
              <p className="pt-3 text-body text-pretty text-muted-foreground">
                Its chats show here once {name} is back.
              </p>
            )}
            {!isPending && !hasTabs && (
              <Empty className="pt-16">
                <EmptyTitle>What can I do for you?</EmptyTitle>
                <EmptyDescription>
                  Ask for anything. It works on {name}, with the files and tools
                  there, and goes on when you close Connect.
                </EmptyDescription>
              </Empty>
            )}
            {hasTabs && (
              <Tabs
                className="pt-2"
                value={shown}
                onValueChange={(picked) =>
                  go({ tab: TABS.find(({ id }) => id === picked)?.id ?? shown })
                }
              >
                <TabsList aria-label="Assistant">
                  {TABS.map(({ id, name }) => (
                    <TabsTab key={id} value={id}>
                      {name}
                    </TabsTab>
                  ))}
                </TabsList>
                <TabsPanels anywhere>
                  <TabsPanel value="chats">
                    {!isPending && chats.length === 0 && (
                      <p className={LINE_CLASS}>
                        No chats now. Ask for anything below.
                      </p>
                    )}
                    <ChatRows
                      chats={chats}
                      open={chatId}
                      isHere={isHere}
                      agentOf={(agentId) => agentOf(self, agentId)}
                      onOpen={(opened) => go({ chatId: opened })}
                      onRename={(renamed) => {
                        setNaming(renamed);
                        setIsNaming(true);
                      }}
                      onRemove={(removed) =>
                        send({ _tag: 'RemoveAsked', chatId: removed })
                      }
                    />
                  </TabsPanel>
                  <TabsPanel value="scheduled">
                    {schedules === null && away === null && <LoadingRows />}
                    {schedules === null && away !== null && (
                      <p className={LINE_CLASS}>
                        What is scheduled shows here once {name} is back.
                      </p>
                    )}
                    {schedules?.length === 0 && (
                      <p className={LINE_CLASS}>
                        Nothing is scheduled. Say when you want something, such
                        as “Every Monday at 9, clean up my todos”.
                      </p>
                    )}
                    {schedules !== null && schedules.length > 0 && (
                      <ScheduledRows
                        schedules={schedules}
                        chats={chats}
                        isHere={isHere}
                        onOpen={(opened) => go({ chatId: opened })}
                        onChange={(scheduleId, change) =>
                          send({
                            _tag: 'ScheduleChangeAsked',
                            scheduleId,
                            change,
                          })
                        }
                        onRemove={(scheduleId) =>
                          send({ _tag: 'ScheduleRemoveAsked', scheduleId })
                        }
                      />
                    )}
                  </TabsPanel>
                  <TabsPanel value="memory">
                    {memories === null && away === null && <LoadingRows />}
                    {memories === null && away !== null && (
                      <p className={LINE_CLASS}>
                        What it remembers shows here once {name} is back.
                      </p>
                    )}
                    {memories?.length === 0 && (
                      <p className={LINE_CLASS}>
                        It remembers nothing yet. Say what every chat should
                        know, such as “Always keep answers short”.
                      </p>
                    )}
                    {memories !== null && memories.length > 0 && (
                      <MemoryRows
                        computer={name}
                        memories={memories}
                        isHere={isHere}
                        onChange={(memory) =>
                          send({ _tag: 'MemoryChangeAsked', ...memory })
                        }
                        onForget={(memoryId) =>
                          send({ _tag: 'ForgetAsked', memoryId })
                        }
                      />
                    )}
                  </TabsPanel>
                </TabsPanels>
              </Tabs>
            )}
          </Page>
        </TrailScreen>
        <TrailNext
          open={chatId !== null}
          onOpenChange={(isOpen) =>
            go({ chatId: isOpen ? props.justClosed : null })
          }
        >
          {chat}
        </TrailNext>
      </Trail>
      <ToastNotice
        type="error"
        title={
          model.refused === null || chatId !== null
            ? null
            : `That didn’t work: ${model.refused}`
        }
        onGone={() => send({ _tag: 'NoticeGone', notice: 'refused' })}
      />
      <ToastNotice
        about={removed}
        title={
          removed === null || chatId !== null ? null : removedLine(removed)
        }
        action={
          isHere
            ? { label: 'Undo', onAction: () => send({ _tag: 'UndoAsked' }) }
            : null
        }
        onGone={() => send({ _tag: 'NoticeGone', notice: 'removed' })}
      />
      <Rename
        isOpen={isNaming}
        title="Rename this chat"
        name={naming?.title ?? ''}
        onClose={() => setIsNaming(false)}
        onRename={(title) => {
          if (naming !== null)
            send({ _tag: 'RenameAsked', chatId: naming.chatId, title });
        }}
      />
    </div>
  );
}
