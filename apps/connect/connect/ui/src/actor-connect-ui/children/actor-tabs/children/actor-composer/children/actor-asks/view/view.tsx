import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ComposerFrame } from '@kestack/web-platform/ui/blocks/chat';
import {
  feedback,
  SPRING,
  useReduceMotion,
} from '@kestack/web-platform/ui/foundations';
import { reachOf } from '../../../../../../../shared/index.ts';
import { about } from '../../../../../shared/index.ts';
import { AboveComposer, SavingMark } from '../../../../../view/shared/index.ts';
import { SURFACE_CLASS } from '../../../view/shared/index.ts';
import type { AsksShape } from '../shape.ts';
import {
  askNow,
  isRecording,
  isSmall,
  lineNow,
  questionNow,
  sayable,
  sayingNow,
} from '../shared/index.ts';
import type { QuestionNow } from '../shared/index.ts';
import { AddApp, Delete } from './decisions.tsx';
import { OwnWords, Said } from './own-words.tsx';
import { Questions } from './questions.tsx';
import { Small } from './small.tsx';
import { Top } from './top.tsx';

const SMALL_HEIGHT = '4rem';

const AT_ONCE = { type: false } as const;

export function Body(self: ViewPropsOf<typeof AsksShape>) {
  const { root, props, model, state, send } = self;
  const isStill = useReduceMotion();
  const ask = askNow(self);
  const line = lineNow(self);
  if (ask === null || line === null) return null;
  const { askId } = ask;
  const isHere = reachOf(props) !== null;
  const isOff = state._tag !== 'Still';
  const small = isSmall(self);
  const question = questionNow(self);
  const sendAnswers = () => {
    if (isOff) return;
    feedback('sent');
    send({ _tag: 'AnswerAsked', askId });
  };
  const show = (itemId: string) =>
    send({ _tag: 'QuestionShown', askId, itemId });
  const decide = (isYes: boolean) =>
    send({ _tag: 'DecideAsked', askId, isYes });
  return (
    <div {...root} className="contents">
      {model.refused !== null && (
        <AboveComposer>
          <p role="alert" className="text-label text-pretty text-destructive">
            {model.refused}
          </p>
        </AboveComposer>
      )}
      <ComposerFrame
        aria-label={line.label}
        onSend={() => {
          if (question === null || small || isOff) return;
          if (question.next === null) sendAnswers();
          else show(question.next);
        }}
      >
        <motion.div
          className={SURFACE_CLASS}
          initial={{ height: SMALL_HEIGHT }}
          animate={{ height: small ? SMALL_HEIGHT : 'auto' }}
          transition={isStill ? AT_ONCE : SPRING}
        >
          {small ? (
            <Small
              words={line.words}
              about={line.waiting}
              onOpen={() => send({ _tag: 'SizeTurned', askId, isSmall: false })}
            />
          ) : (
            <>
              <Top
                isOff={isOff}
                isStopping={state._tag === 'Stopping'}
                onStop={isHere ? () => send({ _tag: 'StopAsked' }) : null}
                onShrink={() =>
                  send({ _tag: 'SizeTurned', askId, isSmall: true })
                }
              >
                <span role="status" className="truncate tabular-nums">
                  {line.top}
                </span>
                <SavingMark
                  about={about.answer(
                    props.computer.computerId,
                    props.chatId,
                    askId,
                  )}
                  name={line.words}
                />
              </Top>
              {question !== null && (
                <Questions
                  key={askId}
                  now={question}
                  isOff={isOff}
                  isRecording={isRecording(self)}
                  onShow={show}
                  onPick={(itemId, choiceId) =>
                    send({ _tag: 'Picked', askId, itemId, choiceId })
                  }
                  onSend={sendAnswers}
                  ownWords={(page) => <Own self={self} page={page} />}
                />
              )}
              {ask._tag === 'Delete' && (
                <Delete question={ask.question} isOff={isOff} on={decide} />
              )}
              {ask._tag === 'AddApp' && (
                <AddApp
                  ask={ask}
                  computer={props.computer.name}
                  isOff={isOff || !isHere}
                  on={decide}
                />
              )}
            </>
          )}
        </motion.div>
      </ComposerFrame>
    </div>
  );
}

function Own({
  self,
  page: { item, picks },
}: {
  readonly self: ViewPropsOf<typeof AsksShape>;
  readonly page: QuestionNow['pages'][number];
}): ReactNode {
  const { send, state } = self;
  const which = { askId: askNow(self)?.askId ?? '', itemId: item.id };
  const saying = sayingNow(self, which);
  if (saying !== null)
    return (
      <Said
        saying={saying}
        onAccept={() => send({ _tag: 'AcceptAsked' })}
        onDrop={() => send({ _tag: 'DropAsked' })}
      />
    );
  const isOnly = item.choices.length === 0;
  if (!item.other && !isOnly) return null;
  return (
    <OwnWords
      label={isOnly ? item.text : 'Your own answer'}
      hint={
        isOnly
          ? 'Your answer…'
          : item.multiple
            ? 'Anything else…'
            : 'Something else…'
      }
      text={picks.text}
      isSecret={item.secret}
      isOff={state._tag !== 'Still'}
      onType={(text) => send({ _tag: 'Typed', ...which, text })}
      onTalk={
        sayable(self, which)
          ? () =>
              send({
                _tag: 'TalkAsked',
                ...which,
                talkId: crypto.randomUUID(),
              })
          : null
      }
    />
  );
}
