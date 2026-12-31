import { useState } from 'react';
import { EllipsisIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Composer,
  ComposerTextarea,
  Transcript,
} from '@kestack/web-platform/ui/blocks/chat';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { feedback } from '@kestack/web-platform/ui/foundations';
import { awayLine, reachOf } from '../../../../../../../shared/index.ts';
import { Rename } from '../../../../../view/shared/index.ts';
import {
  AboveComposer,
  ChatActions,
  FixIt,
  readPrompt,
  Unsent,
  Uses,
  UsesPage,
  useWasOpen,
} from '../../../view/shared/index.ts';
import { usesLine } from '../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';
import {
  canSend,
  closedWhy,
  isRunning,
  linesIn,
  modelGone,
} from '../shared/index.ts';
import type { Line } from '../shared/index.ts';
import type { Picked } from './asked.tsx';
import { ChatLine } from './chat-line.tsx';

const keyOf = ({ key }: Line) => key;

export function Body(self: ViewPropsOf<typeof ChatShape>) {
  const { root, state, model, props, data, send } = self;
  const { chat, computer, agent, apps, isComing, isUses } = props;
  const [isNaming, setNaming] = useState(false);
  const [picked, setPicked] = useState<Readonly<Record<string, Picked>>>({});
  const read = data.messages.value;
  const lines = linesIn(self);
  const isHere = reachOf(props) !== null;
  const why = closedWhy(props);
  const gone = isRunning(props) ? null : modelGone(props);
  const wasUses = useWasOpen(isUses);
  const showUses = (isShown: boolean) =>
    send({
      _tag: 'Went',
      to: {
        _tag: 'Assistant',
        computerId: computer.computerId,
        chatId: props.chatId,
        isUses: isShown,
      },
    });
  const away = awayLine(props.connections, computer);
  const title = chat?.title ?? 'Chat';
  const problem = model.refused ?? props.refused ?? chat?.problem ?? null;
  return (
    <div {...root} className="contents">
      <Trail>
        <TrailScreen name={title}>
          <Page
            scroll={false}
            header={
              <Header>
                <TrailBack label="Back to your chats" />
                <HeaderTitle subtitle={away}>{title}</HeaderTitle>
                {chat !== null && (
                  <HeaderActions>
                    <Menu>
                      <MenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="More for this chat"
                          />
                        }
                      >
                        <EllipsisIcon aria-hidden />
                      </MenuTrigger>
                      <MenuContent align="end">
                        <ChatActions
                          isOff={!isHere}
                          onRename={() => setNaming(true)}
                          onRemove={() => send({ _tag: 'RemoveAsked' })}
                        />
                      </MenuContent>
                    </Menu>
                  </HeaderActions>
                )}
              </Header>
            }
          >
            {chat === null && !isComing ? (
              <p className="mx-auto w-full max-w-3xl px-4 pt-4 text-body text-pretty text-muted-foreground md:px-8">
                This chat isn’t on {computer.name} any more.
              </p>
            ) : lines.length === 0 && read._tag === 'Pending' ? (
              <LoadingLines />
            ) : (
              <Transcript
                key={read._tag === 'Pending' ? 'what is known' : 'all of it'}
                items={lines}
                keyOf={keyOf}
                pinned={model.pinned}
                label={title}
              >
                {(line) => (
                  <ChatLine
                    line={line}
                    self={self}
                    isHere={isHere}
                    picked={picked}
                    onPick={(request, picks) =>
                      setPicked({ ...picked, [request]: picks })
                    }
                  />
                )}
              </Transcript>
            )}
            {chat !== null && (
              <>
                <Unsent
                  prompts={props.unsent}
                  isOff={!canSend(props)}
                  onRetry={(promptId) => send({ _tag: 'RetryAsked', promptId })}
                  onDrop={(promptId) => send({ _tag: 'DropAsked', promptId })}
                />
                {problem !== null && (
                  <AboveComposer>
                    <p
                      role="alert"
                      className="text-label text-pretty text-destructive"
                    >
                      {problem}
                    </p>
                  </AboveComposer>
                )}
                <Composer
                  running={isRunning(props)}
                  sendLabel={away ?? 'Send reply'}
                  stopLabel={away ?? 'Stop the Assistant'}
                  stopDisabled={state._tag === 'Stopping' || !isHere}
                  sendDisabled={!canSend(props)}
                  reason={
                    why ??
                    (gone === null ? null : (
                      <FixIt
                        why={gone}
                        fix="Pick another"
                        onFix={() => showUses(true)}
                      />
                    ))
                  }
                  chips={
                    <Uses
                      title="This chat uses"
                      line={usesLine(agent, chat.settings, apps, chat.without)}
                      onOpen={() => showUses(true)}
                    />
                  }
                  onStop={() => send({ _tag: 'StopAsked' })}
                  onSend={(form) => {
                    const prompt = readPrompt(form);
                    if (prompt === null) return;
                    feedback('sent');
                    send({ _tag: 'SendAsked', ...prompt });
                  }}
                >
                  <ComposerTextarea
                    name="text"
                    aria-label="Reply"
                    placeholder="Reply…"
                    disabled={why !== null}
                  />
                </Composer>
              </>
            )}
          </Page>
        </TrailScreen>
        <TrailNext open={isUses} onOpenChange={showUses}>
          {chat !== null && wasUses && (
            <UsesPage
              title="This chat uses"
              back={`Back to ${title}`}
              line={
                agent === null
                  ? props.hasAgents
                    ? 'Its agent was removed.'
                    : '…'
                  : `It stays with ${agent.name}. A change counts from your next message.`
              }
              away={away}
              agent={agent}
              settings={chat.settings}
              agents={[]}
              apps={apps}
              without={chat.without}
              isOff={!isHere}
              onAgent={() => {}}
              onSettings={(settings) =>
                send({ _tag: 'SettingsChosen', settings })
              }
              onApp={(app, isOn) => send({ _tag: 'AppSwitched', app, isOn })}
            />
          )}
        </TrailNext>
      </Trail>
      <Rename
        isOpen={isNaming}
        title="Rename this chat"
        name={title}
        onClose={() => setNaming(false)}
        onRename={(name) => send({ _tag: 'RenameAsked', title: name })}
      />
    </div>
  );
}

function LoadingLines() {
  return (
    <div
      aria-hidden
      className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-4 px-4 pt-4 md:px-8"
    >
      <Skeleton className="ml-auto h-11 w-48 rounded-3xl" />
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-4 w-full max-w-sm" />
    </div>
  );
}
