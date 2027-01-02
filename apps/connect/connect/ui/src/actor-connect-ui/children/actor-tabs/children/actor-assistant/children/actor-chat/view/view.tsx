import { useCallback, useState } from 'react';
import { EllipsisIcon, SquareIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Transcript, Writing } from '@kestack/web-platform/ui/blocks/chat';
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
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { awayLine, reachOf } from '../../../../../../../shared/index.ts';
import { about } from '../../../../../shared/index.ts';
import {
  AboveComposer,
  ComposerSlot,
  Rename,
  SavingMark,
} from '../../../../../view/shared/index.ts';
import { ChatActions } from '../../../view/shared/index.ts';
import type { ChatShape } from '../shape.ts';
import { isRunning, linesIn, liveCard, openWhy } from '../shared/index.ts';
import type { Line } from '../shared/index.ts';
import type { Picked } from './asked.tsx';
import { ChatLine } from './chat-line.tsx';

const keyOf = ({ key }: Line) => key;

export function Body(self: ViewPropsOf<typeof ChatShape>) {
  const { root, state, model, props, data, send } = self;
  const { chat, computer, isComing } = props;
  const [isNaming, setNaming] = useState(false);
  const [picked, setPicked] = useState<Readonly<Record<string, Picked>>>({});
  const read = data.messages.value;
  const lines = linesIn(self);
  const isHere = reachOf(props) !== null;
  const away = awayLine(props.connections, computer);
  const draw = useCallback(
    (line: Line) => (
      <ChatLine
        line={line}
        self={{ props, model, send }}
        isHere={isHere}
        picked={picked}
        onPick={(request, picks) =>
          setPicked((before) => ({ ...before, [request]: picks }))
        }
      />
    ),
    [props, model, send, isHere, picked],
  );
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
                    <SavingMark
                      about={about.chat(computer.computerId, props.chatId)}
                      name={title}
                    />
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
                id={`${computer.computerId} ${props.chatId}`}
                items={lines}
                keyOf={keyOf}
                pinned={model.pinned}
                keeps={(line) => liveCard(self, line) !== null}
                label={title}
              >
                {draw}
              </Transcript>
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
                <ComposerSlot chatId={props.chatId} />
              </>
            )}
          </Page>
        </TrailScreen>
      </Trail>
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
