import { ClockIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Activity,
  Message,
  MessageActions,
} from '@kestack/web-platform/ui/blocks/chat';
import type { Thing } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { usesLine } from '../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';
import { cardSeen, ranLine, shownFrom } from '../shared/index.ts';
import type { Line } from '../shared/index.ts';
import { Asked } from './asked.tsx';
import type { Picked } from './asked.tsx';
import { Ask } from './cards/ask.tsx';
import { Live } from './cards/live.tsx';
import { Planned } from './cards/planned.tsx';
import { Remembered } from './cards/remembered.tsx';
import { Shown } from './cards/shown.tsx';
import { Steps } from './steps.tsx';

export function ChatLine({
  line,
  self,
  isHere,
  picked,
  onPick,
}: {
  readonly line: Line;
  readonly self: Pick<
    ViewPropsOf<typeof ChatShape>,
    'data' | 'props' | 'model' | 'send'
  >;
  readonly isHere: boolean;
  readonly picked: Readonly<Record<string, Picked>>;
  readonly onPick: (request: string, picked: Picked) => void;
}) {
  const { props, model, send } = self;
  const { apps, agent, chat, schedules, memories, removed } = props;
  switch (line.kind) {
    case 'Said':
      return <Message from="user">{line.text}</Message>;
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
    case 'Planned':
      return (
        <Message from="reply">
          <Planned
            planned={line.planned}
            schedule={
              schedules === null
                ? undefined
                : (schedules.find(
                    ({ scheduleId }) => scheduleId === line.planned.scheduleId,
                  ) ?? null)
            }
            isOff={!isHere}
            canUndo={
              removed?._tag === 'Schedule' &&
              removed.schedule.scheduleId === line.planned.scheduleId
            }
            onChange={(change) =>
              send({
                _tag: 'ScheduleChangeAsked',
                scheduleId: line.planned.scheduleId,
                change,
              })
            }
            onRemove={() =>
              send({
                _tag: 'ScheduleRemoveAsked',
                scheduleId: line.planned.scheduleId,
              })
            }
            onUndo={() => send({ _tag: 'UndoAsked' })}
          />
        </Message>
      );
    case 'Remembered':
      return (
        <Message from="reply">
          <Remembered
            text={line.memory.text}
            isKept={
              memories === null
                ? undefined
                : memories.some(
                    ({ memoryId }) => memoryId === line.memory.memoryId,
                  )
            }
            isOff={!isHere}
            canUndo={
              removed?._tag === 'Memory' &&
              removed.memory.memoryId === line.memory.memoryId
            }
            onForget={() =>
              send({ _tag: 'ForgetAsked', memoryId: line.memory.memoryId })
            }
            onUndo={() => send({ _tag: 'UndoAsked' })}
          />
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
              onClose={() => send({ _tag: 'CardClosed' })}
            />
          )}
        </Message>
      );
    }
    case 'Reply':
      return (
        <Message from="reply">
          <Markdown className="wrap-anywhere" streaming={line.isWriting}>
            {line.text}
          </Markdown>
          {!line.isWriting && (
            <MessageActions>
              <CopyButton
                text={line.text}
                label="Copy the reply"
                flush="start"
              />
            </MessageActions>
          )}
        </Message>
      );
    case 'Steps':
      return (
        <Message from="reply">
          <Steps steps={line.steps} />
        </Message>
      );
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
            computer={props.computer.name}
            apps={apps}
            uses={usesLine(
              agent,
              chat?.settings ?? null,
              apps,
              chat?.without ?? [],
            )}
            isOff={!isHere}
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
          <Activity {...(line.since === null ? {} : { since: line.since })}>
            {line.text}
          </Activity>
        </Message>
      );
  }
}
