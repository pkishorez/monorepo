import type { Reply } from '@kestack/ai-toolkit/projection';
import {
  Activity,
  Message,
  MessageActions,
  Writing,
} from '@kestack/web-platform/ui/blocks/chat';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import type { Line } from '../shared/index.ts';
import { Ask } from './ask.tsx';
import { Asked } from './asked.tsx';
import type { Picked } from './asked.tsx';
import { Steps } from './steps.tsx';

export function ChatLine({
  line,
  isHere,
  answered,
  picked,
  onPick,
  onAnswer,
  onDecide,
}: {
  readonly line: Line;
  readonly isHere: boolean;
  readonly answered: ReadonlyArray<string>;
  readonly picked: Readonly<Record<string, Picked>>;
  readonly onPick: (request: string, picked: Picked) => void;
  readonly onAnswer: (request: string, reply: Reply) => void;
  readonly onDecide: (askId: string, isYes: boolean) => void;
}) {
  switch (line.kind) {
    case 'Said':
      return <Message from="user">{line.text}</Message>;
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
            isOff={!isHere || answered.includes(line.item.question.request)}
            picked={picked[line.item.question.request] ?? {}}
            onPick={(picks) => onPick(line.item.question.request, picks)}
            onAnswer={(reply) => onAnswer(line.item.question.request, reply)}
          />
        </Message>
      );
    case 'Ask':
      return (
        <Message from="reply">
          <Ask
            ask={line.ask}
            app={line.app}
            isOff={!isHere}
            onDecide={(isYes) => onDecide(line.ask.askId, isYes)}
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
