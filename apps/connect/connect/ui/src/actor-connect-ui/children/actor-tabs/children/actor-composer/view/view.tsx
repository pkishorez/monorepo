import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ComposerFrame } from '@kestack/web-platform/ui/blocks/chat';
import { feedback } from '@kestack/web-platform/ui/foundations';
import { awayLine } from '../../../../../shared/index.ts';
import { appsLine, there } from '../../../shared/index.ts';
import { AboveComposer } from '../../../view/shared/index.ts';
import type { ComposerShape } from '../shape.ts';
import {
  agentNow,
  appsNow,
  blockedBy,
  canSend,
  canTalk,
  faceNow,
  hasSend,
  isClosed,
  isSending,
  modelLine,
  modelNow,
  saidNow,
  unsentHere,
} from '../shared/index.ts';
import { AppsDrawer } from './apps-drawer.tsx';
import { Bar } from './bar.tsx';
import { Choices } from './choices.tsx';
import { FixIt } from './fix-it.tsx';
import { Unsent } from './unsent.tsx';

export function Body({
  modelPicker,
  ...self
}: ViewPropsOf<typeof ComposerShape> & { readonly modelPicker: ReactNode }) {
  const { root, props, model, state, send } = self;
  const { computer, connections, chatId, drawer } = props;
  const { computerId } = computer;
  const isNew = chatId === null;
  const away = awayLine(connections, computer);
  const isHere = there(props) !== null;
  const apps = appsNow(self);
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
  return (
    <div {...root} className="contents">
      <Unsent
        prompts={unsentHere(self)}
        isOff={isNew ? !isHere : !canSend(self)}
        onRetry={(promptId) => send({ _tag: 'RetryAsked', promptId })}
        onDrop={(promptId) => send({ _tag: 'UnsentDropped', promptId })}
      />
      {state._tag === 'Unwritten' && (
        <AboveComposer>
          <p role="alert" className="text-label text-pretty text-destructive">
            {state.why}
          </p>
        </AboveComposer>
      )}
      <ComposerFrame
        aria-label={isNew ? 'New chat' : 'Reply in this chat'}
        onSend={sendNow}
      >
        {!(isClosed(self) && face === 'Empty') && (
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
            choices={
              <Choices
                isShown={props.isShown}
                agent={agent}
                model={modelNow(self)}
                modelLabel={`${isNew ? 'A new chat uses' : 'This chat uses'}: ${modelLine(self)}`}
                apps={apps}
                appsLabel={`${isNew ? 'A new chat may use' : 'This chat may use'}: ${appsLine(apps.filter(({ isOn }) => isOn))}`}
                onModel={() => show('Model')}
                onApps={() => show('Apps')}
              />
            }
            on={{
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
      <AppsDrawer
        isOpen={drawer === 'Apps'}
        apps={apps}
        isOff={!isNew && !isHere}
        onSwitch={(app, isOn) => send({ _tag: 'AppSwitched', app, isOn })}
        onSwitchAll={(isOn) => send({ _tag: 'AllAppsSwitched', isOn })}
        onClose={() => show(null)}
      />
    </div>
  );
}
