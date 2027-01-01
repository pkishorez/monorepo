import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import {
  ArrowUpIcon,
  AudioLinesIcon,
  CheckIcon,
  KeyboardIcon,
  MicIcon,
  XIcon,
} from 'lucide-react';
import { VoiceField } from '@kestack/web-platform/ui/blocks/voice-field';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn, feedback } from '@kestack/web-platform/ui/foundations';
import { useTalking } from '../../../../../view/shared/index.ts';
import type { Face } from '../shared/index.ts';
import { Field } from './field.tsx';
import { TextBox } from './text-box.tsx';
import { Words } from './words.tsx';

const BOX_CLASS =
  'relative rounded-[2rem] bg-foreground/5 inset-ring-(length:--hairline) inset-ring-foreground/10 transition-[translate,scale,opacity] duration-[380ms] ease-[cubic-bezier(0.32,0.72,0,1)]';

const COMES_BACK_CLASS =
  'origin-bottom motion-safe:starting:-translate-y-4 motion-safe:starting:scale-x-75 starting:opacity-40';

const ROUND_CLASS = 'absolute top-2 size-12 rounded-full [&_svg]:size-5';

const SOFT_CLASS =
  'bg-foreground/10 not-data-disabled:not-data-pending:hover:bg-foreground/15';

const SIDE_CLASS = cn(ROUND_CLASS, SOFT_CLASS, 'left-2');

const MIDDLE_CLASS = cn(
  ROUND_CLASS,
  SOFT_CLASS,
  'right-16 transition-[translate,scale,opacity] duration-200 ease-out motion-safe:starting:translate-x-3 motion-safe:starting:scale-80 starting:opacity-0',
);

const END_CLASS = cn(ROUND_CLASS, 'right-2');

const WAITING = {
  Finishing: 'Writing it down…',
  Rewriting: 'Writing it down…',
} as const;

const once = (act: () => void) => (event: MouseEvent) => {
  if (event.detail < 2) act();
};

const SPOKEN: Readonly<Partial<Record<Face, string>>> = {
  Talking: 'Listening',
  Finishing: 'Writing it down',
  Rewriting: 'Writing it down',
};

const waitingFor = (face: Face, preparing: number | null) => {
  if (face === 'Finishing' || face === 'Rewriting') return WAITING[face];
  return preparing === null
    ? 'Listening…'
    : `Listening… Getting ready to write, ${Math.round(preparing * 100)}%`;
};

export function Bar({
  face,
  isNew,
  hasMicrophone,
  isClosed,
  text,
  sure,
  draft,
  preparing,
  talkId,
  sendLabel,
  isSendOff,
  on,
}: {
  readonly face: Face;
  readonly isNew: boolean;
  readonly hasMicrophone: boolean;
  readonly isClosed: boolean;
  readonly text: string;
  readonly sure: string;
  readonly draft: string;
  readonly preparing: number | null;
  readonly talkId: string | null;
  readonly sendLabel: string;
  readonly isSendOff: boolean;
  readonly on: {
    readonly talk: () => void;
    readonly accept: () => void;
    readonly drop: () => void;
    readonly again: () => void;
    readonly form: (form: 'Voice' | 'Typing') => void;
    readonly type: (text: string) => void;
    readonly send: () => void;
  };
}) {
  const [wantsBig, setBig] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const isBig = wantsBig && face !== 'Rest';
  const grow = () => setBig(!isBig);
  const isHearing = face === 'Talking';
  const here = (name: string) => (isNew ? name : `${name} in this chat`);

  useEffect(() => {
    if (face === 'Rest') setBig(false);
  }, [face]);
  useEffect(() => {
    if (!isBig) return;
    const shrink = ({ target }: PointerEvent) => {
      if (target instanceof Node && box.current?.contains(target) === false)
        setBig(false);
    };
    document.addEventListener('pointerdown', shrink);
    return () => document.removeEventListener('pointerdown', shrink);
  }, [isBig]);

  return (
    <div ref={box} className={cn(BOX_CLASS, isHearing && COMES_BACK_CLASS)}>
      <p role="status" className="sr-only">
        {SPOKEN[face]}
      </p>
      <TextBox
        isShown={face !== 'Rest'}
        isBig={isBig}
        text={face === 'Typing' ? text : `${sure} ${draft}`}
        onBig={grow}
      >
        {face === 'Typing' ? (
          <Field
            isNew={isNew}
            isOff={isClosed}
            text={text}
            isBig={isBig}
            onType={on.type}
          />
        ) : (
          face !== 'Rest' && (
            <Words
              sure={sure}
              draft={draft}
              waiting={waitingFor(face, preparing)}
              isBig={isBig}
              onPress={grow}
            />
          )
        )}
      </TextBox>
      <div className="relative h-16">
        {face !== 'Typing' && (
          <div
            className="absolute inset-0 cursor-pointer"
            onClick={face === 'Rest' && !isClosed ? once(on.talk) : grow}
          >
            <Dots
              talkId={talkId}
              right={isHearing || face === 'Held' ? 118 : 116}
            />
          </div>
        )}
        {face === 'Typing' && hasMicrophone && (
          <Round
            className={SIDE_CLASS}
            label={here('Voice')}
            onPress={() => on.form('Voice')}
          >
            <AudioLinesIcon aria-hidden />
          </Round>
        )}
        {(face === 'Rest' || face === 'Held') && (
          <Round
            className={SIDE_CLASS}
            label={here('Keyboard')}
            onPress={() => on.form('Typing')}
          >
            <KeyboardIcon aria-hidden />
          </Round>
        )}
        {face !== 'Typing' && face !== 'Rest' && face !== 'Held' && (
          <Round className={SIDE_CLASS} label="Throw away" onPress={on.drop}>
            <XIcon aria-hidden />
          </Round>
        )}
        {(isHearing || face === 'Finishing') && (
          <Round
            className={MIDDLE_CLASS}
            label="Accept"
            haptic="none"
            isOff={!isHearing}
            onPress={once(() => {
              feedback('press', 'success');
              on.accept();
            })}
          >
            <CheckIcon aria-hidden />
          </Round>
        )}
        {face === 'Held' && (
          <Round
            className={MIDDLE_CLASS}
            label={here('Say more')}
            haptic="firm"
            isOff={isClosed}
            onPress={on.talk}
          >
            <MicIcon aria-hidden />
          </Round>
        )}
        {face === 'Rest' ? (
          <Button
            type="button"
            className="absolute top-2 right-2 h-12 w-23 rounded-full text-control"
            aria-label={here('Talk')}
            disabled={isClosed}
            onClick={once(on.talk)}
          >
            Talk
          </Button>
        ) : face === 'Unwritten' || face === 'Rewriting' ? (
          <Button
            type="button"
            className="absolute top-2 right-2 h-12 rounded-full px-5 text-control"
            disabled={face === 'Rewriting'}
            onClick={on.again}
          >
            Try again
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            className={END_CLASS}
            aria-label={sendLabel}
            disabled={isSendOff}
            onMouseDown={(event) => event.preventDefault()}
            onClick={on.send}
          >
            <ArrowUpIcon aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}

function Dots({
  talkId,
  right,
}: {
  readonly talkId: string | null;
  readonly right: number;
}) {
  const { talk } = useTalking();
  const mine = talkId !== null && talk?.talkId === talkId ? talk : null;
  return (
    <VoiceField
      wave={mine?.wave ?? null}
      ms={mine?.ms ?? 0}
      isHearing={talkId !== null}
      left={62}
      right={right}
    />
  );
}

function Round({
  className,
  label,
  haptic = 'light',
  isOff = false,
  onPress,
  children,
}: {
  readonly className: string;
  readonly label: string;
  readonly haptic?: 'light' | 'firm' | 'none';
  readonly isOff?: boolean;
  readonly onPress: (event: MouseEvent) => void;
  readonly children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      haptic={haptic}
      className={className}
      aria-label={label}
      disabled={isOff}
      onClick={onPress}
    >
      {children}
    </Button>
  );
}
