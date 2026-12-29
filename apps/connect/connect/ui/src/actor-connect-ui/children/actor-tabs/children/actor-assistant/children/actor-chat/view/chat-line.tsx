import { ClockIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Activity,
  Message,
  MessageActions,
  Writing,
} from '@kestack/web-platform/ui/blocks/chat';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { usesLine } from '../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';
import { ranLine, shownFrom } from '../shared/index.ts';
import type { Line } from '../shared/index.ts';
import { Asked } from './asked.tsx';
import type { Picked } from './asked.tsx';
import { Ask } from './cards/ask.tsx';
import { Planned } from './cards/planned.tsx';
import { Remembered } from './cards/remembered.tsx';
import { Shown } from './cards/shown.tsx';
import { Steps } from './steps.tsx';

export function ChatLine({
  line,
  self: { props, model, send },
  isHere,
  picked,
  onPick,
}: {
  readonly line: Line;
  readonly self: Pick<
    ViewPropsOf<typeof ChatShape>,
    'props' | 'model' | 'send'
  >;
  readonly isHere: boolean;
  readonly picked: Readonly<Record<string, Picked>>;
  readonly onPick: (request: string, picked: Picked) => void;
}) {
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
    case 'Shown':
      return (
        <Message from="reply">
          <Shown
            {...shownFrom(props, line)}
            onOpen={(thing) =>
              send({
                _tag: 'Went',
                to: { _tag: 'OpenApp', app: line.app, thing },
              })
            }
          />
        </Message>
      );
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
            apps={apps}
            uses={usesLine(agent, apps, chat?.without ?? [])}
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
          {line.text === null ? (
            <Writing label="The Assistant is working" />
          ) : (
            <Activity>{line.text}</Activity>
          )}
        </Message>
      );
  }
}
