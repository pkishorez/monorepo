import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ComposerFrame } from '@kestack/web-platform/ui/blocks/chat';
import { feedback } from '@kestack/web-platform/ui/foundations';
import { awayLine } from '../../../../../shared/index.ts';
import { arrivedSeen } from '../../../shared/index.ts';
import { AboveComposer } from '../../../view/shared/index.ts';
import type { ComposerShape } from '../shape.ts';
import {
  agentNow,
  asksNow,
  blockedBy,
  canTalk,
  faceNow,
  filesNow,
  filesProblem,
  hasSend,
  isClosed,
  isSending,
  modelLine,
  modelNow,
  saidNow,
} from '../shared/index.ts';
import { Bar } from './bar.tsx';
import { Choices } from './choices.tsx';
import { DropHere } from './files/drop-here.tsx';
import type { GivenFiles } from './files/given.ts';
import { useGivenFiles } from './files/use-given-files.ts';
import { FixIt } from './fix-it.tsx';

export function Body({
  asks,
  modelPicker,
  ...self
}: ViewPropsOf<typeof ComposerShape> & {
  readonly asks: ReactNode;
  readonly modelPicker: ReactNode;
}) {
  const { root, props, model, state, send } = self;
  const { computer, connections, chatId, drawer } = props;
  const { computerId } = computer;
  const isNew = chatId === null;
  const away = awayLine(connections, computer);
  const agent = agentNow(self);
  const blocked = away === null ? blockedBy(self) : null;
  const face = faceNow(self);
  const mayTalk = canTalk(self);
  const maySend = hasSend(self);
  const show = (which: typeof drawer) =>
    send({ _tag: 'DrawerShown', drawer: which });
  const sendNow = () => {
    if (!maySend) return;
    feedback('sent');
    send({
      _tag: 'SendAsked',
      chatId: crypto.randomUUID(),
      promptId: crypto.randomUUID(),
    });
  };
  const files = filesNow(self);
  const problem = filesProblem(self);
  const isGone = isClosed(self) && face === 'Empty';
  const add = ({ files: given, hasFolders }: GivenFiles) =>
    send({
      _tag: 'FilesAdded',
      files: given.map((file) => ({ fileId: crypto.randomUUID(), file })),
      hasFolders,
    });
  const isAsked = asksNow(self).length > 0;
  const isOver = useGivenFiles(props.isShown && !isGone && !isAsked, add);
  const fix = () => {
    if (blocked?.fix === 'PickAnother') return show('Model');
    send({
      _tag: 'Went',
      to:
        agent === null
          ? { _tag: 'Computer', computerId }
          : { _tag: 'Agent', computerId, agent: agent.agentId },
    });
  };
  if (isAsked)
    return (
      <div {...root} className="contents">
        {asks}
      </div>
    );
  return (
    <div {...root} className="contents">
      {state._tag === 'Unwritten' && (
        <AboveComposer>
          <p role="alert" className="text-label text-pretty text-destructive">
            {state.why}
          </p>
        </AboveComposer>
      )}
      {problem !== null && (
        <AboveComposer>
          <p role="alert" className="text-label text-pretty text-destructive">
            {problem}
          </p>
        </AboveComposer>
      )}
      {isOver && <DropHere />}
      <ComposerFrame
        aria-label={isNew ? 'New chat' : 'Reply in this chat'}
        onSend={sendNow}
      >
        {!isGone && (
          <Bar
            face={face}
            isShown={props.isShown}
            isNew={isNew}
            canTalk={mayTalk}
            canSend={maySend}
            isSending={isSending(self)}
            text={model.text}
            isTyping={model.isTyping}
            isUnfolded={model.isUnfolded}
            {...saidNow(self)}
            preparing={state._tag === 'Talking' ? state.preparing : null}
            talkId={state._tag === 'Talking' ? state.talkId : null}
            files={files}
            arrived={arrivedSeen(self)}
            onFile={{
              remove: (fileId) => send({ _tag: 'FileRemoved', fileId }),
              tryAgain: (fileId) => send({ _tag: 'FileTried', fileId }),
              find: (fileId, file) => send({ _tag: 'FileFound', fileId, file }),
            }}
            choices={
              <Choices
                isShown={props.isShown}
                agent={agent}
                model={modelNow(self)}
                modelLabel={`${isNew ? 'A new chat uses' : 'This chat uses'}: ${modelLine(self)}`}
                onModel={() => show('Model')}
              />
            }
            on={{
              add: (given) => add({ files: given, hasFolders: false }),
              talk: () =>
                send({ _tag: 'TalkAsked', talkId: crypto.randomUUID() }),
              accept: () => send({ _tag: 'AcceptAsked' }),
              drop: () => send({ _tag: 'DropAsked' }),
              again: () => send({ _tag: 'WriteAsked' }),
              type: (text) => send({ _tag: 'Typed', text }),
              typing: (isOn) => send({ _tag: 'TypingTurned', isOn }),
              unfold: (isOn) => send({ _tag: 'Unfolded', isOn }),
              send: sendNow,
            }}
          />
        )}
        {blocked !== null && (
          <p className="pb-1 text-center text-caption text-pretty text-muted-foreground">
            {blocked.fix === null ? (
              blocked.why
            ) : (
              <FixIt
                why={blocked.why}
                fix={blocked.fix === 'SetUp' ? 'Set it up' : 'Pick another'}
                onFix={fix}
              />
            )}
          </p>
        )}
      </ComposerFrame>
      {modelPicker}
    </div>
  );
}
