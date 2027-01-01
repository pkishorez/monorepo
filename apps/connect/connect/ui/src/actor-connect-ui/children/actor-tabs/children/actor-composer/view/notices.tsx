import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import type { ComposerShape } from '../shape.ts';
import { titleNow } from '../shared/index.ts';

const CUT_OFF = 'Something else took the microphone. What you said is kept.';

export function Notices(self: ViewPropsOf<typeof ComposerShape>) {
  const { root, model, props, send } = self;
  const { notice, refused } = model;
  const { computer, chatId } = props;
  const onGone = () => send({ _tag: 'NoticeGone' });
  return (
    <div {...root} className="contents">
      <ToastNotice
        about={notice}
        title={notice?._tag === 'ThrownAway' ? 'Thrown away' : null}
        action={{
          label: 'Undo',
          onAction: () => send({ _tag: 'UndoAsked' }),
        }}
        onGone={onGone}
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
        onGone={onGone}
      />
      <ToastNotice
        about={notice}
        title={notice?._tag === 'CutOff' ? CUT_OFF : null}
        onGone={onGone}
      />
      <ToastNotice
        type="error"
        title={refused === null ? null : `That didn’t work: ${refused}`}
        onGone={onGone}
      />
    </div>
  );
}
