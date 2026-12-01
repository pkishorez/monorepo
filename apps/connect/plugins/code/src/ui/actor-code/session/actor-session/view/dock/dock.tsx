import { memo, type RefObject, useEffect, useRef } from 'react';
import { SquareIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { Part } from '@kestack/ai-toolkit/projection';
import type {
  Attachment,
  HarnessCard,
  Session,
  Skill,
} from '@kestack/connect-plugin-code/api';
import type { PromptEditorHandle } from '@kestack/web-platform/ui/blocks/prompt-editor';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Choice } from '../../../../logic/shared/index.ts';
import { ModelPicker, PromptComposer } from '../../../../view/shared/index.ts';
import {
  type AsideStep,
  canFork,
  choiceOf,
  cardsOf,
  isRunning,
  type Question,
  type SessionShape,
} from '../../logic/shared/index.ts';
import { AskAside } from './aside.tsx';
import { QuestionPanel } from './question.tsx';
import { ContextRing } from './ring.tsx';

type Context = Extract<Part, { readonly type: 'context' }>;

export type DockProps = {
  readonly send: ViewPropsOf<typeof SessionShape>['send'];
  readonly session: Session | null;
  readonly cards: ReadonlyArray<HarnessCard> | null;
  readonly skills: ReadonlyArray<Skill> | null;
  readonly choice: Choice | null;
  readonly attachments: ReadonlyArray<Attachment>;
  readonly refused: ReadonlyArray<string>;
  readonly sending: boolean;
  readonly stopping: boolean;
  readonly aside: AsideStep;
  readonly answering: boolean;
  readonly problem: string | null;
  readonly unpaged: string | null;
  readonly reason: string | null;
  readonly question: Question | null;
  readonly context: Context | null;
};

const ROW =
  'mx-auto flex w-full max-w-3xl items-center gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

const useClearedOnSent = (
  sending: boolean,
  problem: string | null,
  editor: RefObject<PromptEditorHandle | null>,
) => {
  const was = useRef(sending);
  useEffect(() => {
    if (was.current && !sending && problem === null) editor.current?.clear();
    was.current = sending;
  }, [sending, problem, editor]);
};

function Problem({
  why,
  onRetry,
  onDismiss,
}: {
  readonly why: string;
  readonly onRetry?: () => void;
  readonly onDismiss: () => void;
}) {
  return (
    <div className={ROW}>
      <p
        role="alert"
        className="min-w-0 flex-1 text-caption text-pretty text-failed-foreground"
      >
        {why}
      </p>
      {onRetry !== undefined && (
        <Button
          variant="ghost"
          size="xs"
          onClick={onRetry}
          className="shrink-0"
        >
          Try again
        </Button>
      )}
      <Button
        variant="ghost"
        size="xs"
        flush="end"
        onClick={onDismiss}
        className="shrink-0"
      >
        Dismiss
      </Button>
    </div>
  );
}

function DockBody(props: DockProps) {
  const { send, session } = props;
  const editor = useRef<PromptEditorHandle>(null);
  useClearedOnSent(props.sending, props.problem, editor);
  const running = isRunning(session);
  const choice = choiceOf(session, props.choice, props.cards);
  const forks = canFork(session);
  const dismiss = () => send({ _tag: 'ProblemDismissed' });
  return (
    <>
      {props.unpaged !== null && (
        <Problem
          why={`Couldn’t load older messages. ${props.unpaged}`}
          onRetry={() => send({ _tag: 'OlderAsked' })}
          onDismiss={dismiss}
        />
      )}
      {props.problem !== null && (
        <Problem why={props.problem} onDismiss={dismiss} />
      )}
      {props.question !== null ? (
        <QuestionPanel
          key={props.question.request}
          question={props.question}
          answering={props.answering}
          onAnswer={(reply) =>
            send({
              _tag: 'AnswerAsked',
              request: props.question?.request ?? '',
              reply,
            })
          }
        />
      ) : (
        <PromptComposer
          editor={editor}
          sendLabel={running ? 'Steer' : 'Send'}
          placeholder={running ? 'Steer it as it works' : 'Reply'}
          autoFocus
          harness={session?.harness ?? null}
          skills={props.skills}
          attachments={props.attachments}
          refused={props.refused}
          sending={props.sending}
          reason={props.reason}
          onSend={(text) => send({ _tag: 'SendAsked', text })}
          onAttached={(attachments, refused) =>
            send({ _tag: 'FilesAttached', attachments, refused })
          }
          onRemove={(index) => send({ _tag: 'AttachmentRemoved', index })}
          chip={
            choice !== null && (
              <ModelPicker
                cards={cardsOf(session, props.cards)}
                choice={choice}
                harnessLocked
                disabled={props.reason !== null}
                onChoice={(picked) =>
                  send({ _tag: 'ChoicePicked', choice: picked })
                }
              />
            )
          }
          end={
            <>
              {props.context !== null && (
                <ContextRing
                  used={props.context.used}
                  size={props.context.size}
                />
              )}
              {forks && (
                <AskAside
                  step={props.aside}
                  disabled={props.reason !== null}
                  onOpen={() => send({ _tag: 'AsideOpened' })}
                  onClose={() => send({ _tag: 'AsideClosed' })}
                  onAsk={(text) => send({ _tag: 'AsideAsked', text })}
                />
              )}
              {running && (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  aria-label="Stop"
                  disabled={props.stopping}
                  onClick={() => send({ _tag: 'StopAsked' })}
                >
                  <SquareIcon aria-hidden className="fill-current" />
                </Button>
              )}
            </>
          }
        />
      )}
    </>
  );
}

export const Dock = memo(DockBody);
