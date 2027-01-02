import { useState } from 'react';
import { EllipsisIcon, SquareIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Writing } from '@kestack/web-platform/ui/blocks/chat';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { NotSaved } from '@kestack/web-platform/ui/blocks/saving';
import {
  Trail,
  TrailBack,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { awayLine, reachOf } from '../../../../../../../shared/index.ts';
import {
  about,
  arrivedSeen,
  filesToSendSeen,
} from '../../../../../shared/index.ts';
import {
  AboveComposer,
  ComposerSlot,
  Rename,
  SavingMark,
} from '../../../../../view/shared/index.ts';
import { ChatActions } from '../../../view/shared/index.ts';
import type { ChatShape } from '../shape.ts';
import {
  enlargedCard,
  isRunning,
  linesIn,
  openAgents,
  openWhy,
} from '../shared/index.ts';
import { Agents } from './agents.tsx';
import { Archived } from './archived.tsx';
import { Enlarged } from './cards/live.tsx';
import { Conversation, LoadingLines } from './conversation.tsx';
import { FilesShown } from './files.tsx';

const NOT_WITHIN: ReadonlyArray<string> = [];

export function Body(self: ViewPropsOf<typeof ChatShape>) {
  const { root, state, model, props, data, send } = self;
  const { chat, computer, isComing } = props;
  const [isNaming, setNaming] = useState(false);
  const read = data.messages.value;
  const lines = linesIn(self);
  const isHere = reachOf(props) !== null;
  const away = awayLine(props.connections, computer);
  const talk = { self, isHere };
  const title = chat?.title ?? 'Chat';
  const problem = model.refused ?? props.refused ?? chat?.problem ?? null;
  return (
    <div {...root} className="contents">
      <FilesShown
        files={model.files}
        send={send}
        coming={{ toSend: filesToSendSeen(self), arrived: arrivedSeen(self) }}
      >
        <Trail>
          <TrailScreen name={title}>
            <Page
              scroll={false}
              dock={
                chat?.isArchived === true && (
                  <Archived
                    onBringBack={() => send({ _tag: 'BringBackAsked' })}
                  />
                )
              }
              header={
                <Header>
                  <TrailBack label="Back to your chats" />
                  <HeaderTitle subtitle={away}>{title}</HeaderTitle>
                  {chat !== null && (
                    <HeaderActions>
                      <SavingMark
                        about={about.chat(computer.computerId, props.chatId)}
                        name={title}
                      />
                      {!chat.isArchived && (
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
                              isOff={props.unsent.length > 0}
                              onRename={() => setNaming(true)}
                              onArchive={() => send({ _tag: 'ArchiveAsked' })}
                            />
                          </MenuContent>
                        </Menu>
                      )}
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
                <Conversation
                  {...talk}
                  within={NOT_WITHIN}
                  lines={lines}
                  pinned={model.pinned}
                  label={title}
                />
              )}
              {chat !== null && (
                <>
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
                  {isRunning(props) && isHere && (
                    <Working
                      isStopping={state._tag === 'Stopping'}
                      onStop={() => send({ _tag: 'StopAsked' })}
                    />
                  )}
                  {!chat.isArchived && <ComposerSlot chatId={props.chatId} />}
                </>
              )}
            </Page>
          </TrailScreen>
          <Agents {...talk} open={openAgents(self)} level={0} />
        </Trail>
      </FilesShown>
      <Enlarged
        card={enlargedCard(self)}
        onOpen={(app, thing) =>
          send({ _tag: 'Went', to: { _tag: 'OpenApp', app, thing } })
        }
        onClose={() => send({ _tag: 'CardClosed' })}
        onPlace={(place) => send({ _tag: 'CardPlaced', place })}
        onGone={(place) => send({ _tag: 'CardGone', place })}
      />
      <NotSaved
        change={openWhy(self)}
        onClose={() => send({ _tag: 'WhyClosed' })}
        onDiscard={() => send({ _tag: 'DiscardAsked' })}
        onRetry={() => send({ _tag: 'TryAgainAsked' })}
      />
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

function Working({
  isStopping,
  onStop,
}: {
  readonly isStopping: boolean;
  readonly onStop: () => void;
}) {
  return (
    <div className="@container/above">
      <div className="mx-auto flex h-11 w-full max-w-3xl items-center justify-between pr-4 pl-5 @3xl/above:pr-8 @3xl/above:pl-9">
        <Writing />
        <Button
          variant="secondary"
          size="sm"
          haptic="light"
          className="rounded-full"
          aria-label="Stop the Assistant"
          disabled={isStopping}
          onClick={onStop}
        >
          <SquareIcon aria-hidden className="size-3! fill-current" />
          {isStopping ? 'Stopping…' : 'Stop'}
        </Button>
      </div>
    </div>
  );
}
