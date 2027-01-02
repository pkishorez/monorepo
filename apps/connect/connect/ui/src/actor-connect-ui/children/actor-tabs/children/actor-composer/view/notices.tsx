import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import type { ComposerShape } from '../shape.ts';
import { titleNow } from '../shared/index.ts';

type Which = 'ThrownAway' | 'Kept' | 'CutOff' | 'NotStarted' | 'Refused';

const CUT_OFF = 'Something else took the microphone. What you said is kept.';

export function Notices(self: ViewPropsOf<typeof ComposerShape>) {
  const { root, model, props, send } = self;
  const { notice, refused } = model;
  const { computer, chatId } = props;
  const onGone = (which: Which) => () => send({ _tag: 'NoticeGone', which });
  return (
    <div {...root} className="contents">
      <ToastNotice
        about={notice}
        title={notice?._tag === 'ThrownAway' ? 'Thrown away' : null}
        action={{
          label: 'Undo',
          onAction: () => send({ _tag: 'UndoAsked' }),
        }}
        onGone={onGone('ThrownAway')}
      />
      <ToastNotice
        about={notice}
        title={notice?._tag === 'Kept' ? `Kept in ${titleNow(self)}` : null}
        action={{
          label: 'Go back',
          onAction: () =>
            send({
              _tag: 'Went',
              to: {
                _tag: 'Assistant',
                computerId: computer.computerId,
                chatId,
                drawer: null,
              },
            }),
        }}
        onGone={onGone('Kept')}
      />
      <ToastNotice
        about={notice}
        title={notice?._tag === 'CutOff' ? CUT_OFF : null}
        onGone={onGone('CutOff')}
      />
      <ToastNotice
        type="error"
        about={notice}
        title={notice?._tag === 'NotStarted' ? notice.why : null}
        action={{
          label: 'Try again',
          onAction: () =>
            send({ _tag: 'TalkAsked', talkId: crypto.randomUUID() }),
        }}
        onGone={onGone('NotStarted')}
      />
      <ToastNotice
        type="error"
        title={refused === null ? null : `That didn’t work: ${refused}`}
        onGone={onGone('Refused')}
      />
    </div>
  );
}
