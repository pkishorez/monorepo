import { ClockIcon, SquareIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Activity,
  AgentRow,
  Message,
  MessageActions,
  Steps,
} from '@kestack/web-platform/ui/blocks/chat';
import type { Thing } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { Saving, savingClass } from '@kestack/web-platform/ui/blocks/saving';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FileToSend } from '../../../../../../../../replica/index.ts';
import type { ChatShape } from '../shape.ts';
import {
  cardSeen,
  placeWith,
  ranLine,
  shownFrom,
  timeKnown,
} from '../shared/index.ts';
import type { Line } from '../shared/index.ts';
import { Asked } from './asked.tsx';
import type { Picked } from './asked.tsx';
import { Live } from './cards/live.tsx';
import { Shown } from './cards/shown.tsx';
import { Files } from './said/files.tsx';
import { Waiting } from './said/waiting.tsx';
import { Ask, OwnToolCard } from './own-tools.tsx';
import { drawFile, StepPictures } from './files.tsx';

function StoppedLine({ agent }: { readonly agent: string }) {
  return (
    <p className="flex items-center gap-1.5 text-caption text-muted-foreground">
      <SquareIcon aria-hidden className="size-2.5 shrink-0 fill-current" />
      You stopped {agent}
    </p>
  );
}

export function ChatLine({
  line,
  self,
  toSend,
  isHere,
  within,
  picked,
  onPick,
}: {
  readonly line: Line;
  readonly self: Pick<
    ViewPropsOf<typeof ChatShape>,
    'props' | 'model' | 'send'
  >;
  readonly toSend: ReadonlyArray<FileToSend>;
  readonly isHere: boolean;
  readonly within: ReadonlyArray<string>;
  readonly picked: Readonly<Record<string, Picked>>;
  readonly onPick: (request: string, picked: Picked) => void;
}) {
  const { props, model, send } = self;
  const agent = props.agent?.name ?? 'the agent';
  switch (line.kind) {
    case 'Said':
      return (
        <>
          {line.files.length > 0 && (
            <Files
              toSend={toSend}
              files={line.files}
              isSent={line.saving === 'saved'}
            />
          )}
          <div
            className={cn(
              'flex items-center justify-end gap-2',
              line.files.length > 0 && line.text !== '' && 'mt-1.5',
            )}
          >
            <Saving
              status={line.saving === 'waiting' ? 'saved' : line.saving}
              why={`Why “${line.text}” is not sent`}
              onWhy={() => {
                if (line.changeId !== null)
                  send({ _tag: 'WhyOpened', changeId: line.changeId });
              }}
            />
            {line.text !== '' && (
              <Message
                from="user"
                className={cn(
                  'ml-0',
                  savingClass(
                    line.saving === 'waiting' ? 'queued' : line.saving,
                  ),
                )}
              >
                {line.text}
              </Message>
            )}
          </div>
          {line.saving === 'waiting' && line.changeId !== null && (
            <Waiting self={self} toSend={toSend} promptId={line.changeId} />
          )}
          {line.isUnread && (
            <p className="mt-1.5 pr-1 text-right text-caption text-pretty text-muted-foreground">
              Stopped before {agent} read this
            </p>
          )}
        </>
      );
    case 'Run':
      return (
        <Message from="reply" className="pt-6">
          <p className="flex items-start gap-1.5 text-caption text-pretty text-muted-foreground tabular-nums">
            <ClockIcon aria-hidden className="mt-px size-3.5 shrink-0" />
            {ranLine(line.due, line.at)}
          </p>
          <p className="text-label text-pretty wrap-anywhere">{line.text}</p>
        </Message>
      );
    case 'Shown': {
      const open = (thing: Thing | null) =>
        send({ _tag: 'Went', to: { _tag: 'OpenApp', app: line.app, thing } });
      return (
        <Message from="reply">
          {line.shown.rows === undefined ? (
            <Shown {...shownFrom(props, line)} onOpen={open} />
          ) : (
            <Live
              card={cardSeen(self, line)}
              isFolded={line.isFolded}
              onOpen={open}
              onEnlarge={() => send({ _tag: 'CardEnlarged', card: line.key })}
              onPlace={(place) => send({ _tag: 'CardPlaced', place })}
              onGone={(place) => send({ _tag: 'CardGone', place })}
            />
          )}
        </Message>
      );
    }
    case 'Reply':
      return (
        <Message from="reply">
          <Markdown
            className="wrap-anywhere"
            streaming={line.isWriting}
            file={drawFile}
          >
            {line.text}
          </Markdown>
          {!line.isWriting && (
            <MessageActions>
              <CopyButton
                text={line.text}
                label="Copy the reply"
                flush="start"
              />
              {line.isStopped && <StoppedLine agent={agent} />}
            </MessageActions>
          )}
        </Message>
      );
    case 'Stopped':
      return (
        <Message from="reply">
          <StoppedLine agent={agent} />
        </Message>
      );
    case 'Steps':
      return (
        <Message from="reply">
          <Steps count={line.count} {...timeKnown(line, isHere)} />
          {line.pictures.length > 0 && (
            <StepPictures pictures={line.pictures} />
          )}
        </Message>
      );
    case 'Agent': {
      const { agent: id, name, status } = line;
      return (
        <Message from="reply">
          <AgentRow
            name={name}
            status={status}
            {...timeKnown(line, isHere)}
            isOpen={id !== null && props.agents[within.length] === id}
            onOpen={
              id === null
                ? undefined
                : () =>
                    send({
                      _tag: 'Went',
                      to: placeWith(self, [...within, id]),
                    })
            }
          />
        </Message>
      );
    }
    case 'Asked':
      return (
        <Message from="reply">
          <Asked
            item={line.item}
            isOff={
              !isHere || model.answered.includes(line.item.question.request)
            }
            picked={picked[line.item.question.request] ?? {}}
            onPick={(picks) => onPick(line.item.question.request, picks)}
            onAnswer={(reply) =>
              send({
                _tag: 'AnswerAsked',
                request: line.item.question.request,
                reply,
              })
            }
          />
        </Message>
      );
    case 'Ask':
      return (
        <Message from="reply">
          <Ask
            ask={line.ask}
            self={self}
            onDecide={(isYes, when) =>
              send({
                _tag: 'DecideAsked',
                askId: line.ask.askId,
                isYes,
                when: when ?? null,
              })
            }
          />
        </Message>
      );
    case 'Note':
      return (
        <Message from="reply">
          <p
            className={
              line.isProblem
                ? 'text-label text-pretty wrap-anywhere text-destructive'
                : 'text-label text-pretty text-muted-foreground'
            }
          >
            {line.text}
          </p>
        </Message>
      );
    case 'Doing':
      return (
        <Message from="reply">
          <Activity
            {...(line.since === null || !isHere ? {} : { since: line.since })}
          >
            {line.text}
          </Activity>
        </Message>
      );
    default:
      return (
        <Message from="reply">
          <OwnToolCard card={line} self={self} />
        </Message>
      );
  }
}
