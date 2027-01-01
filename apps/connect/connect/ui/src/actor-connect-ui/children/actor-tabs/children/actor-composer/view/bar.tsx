import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { ArrowUpIcon, CheckIcon, MicIcon, XIcon } from 'lucide-react';
import { VoiceField } from '@kestack/web-platform/ui/blocks/voice-field';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn, feedback } from '@kestack/web-platform/ui/foundations';
import { useTalking } from '../../../../../view/shared/index.ts';
import type { Face } from '../shared/index.ts';
import { Field } from './field.tsx';
import { TextBox } from './text-box.tsx';
import { Words } from './words.tsx';

const BOX_CLASS =
  'relative grid grid-cols-[minmax(0,1fr)_auto] overflow-clip rounded-[2rem] bg-foreground/5 inset-ring-(length:--hairline) inset-ring-foreground/10 transition-[height] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none';

const SIZES = {
  one: 'h-16 grid-rows-[4rem]',
  two: 'h-36.5 grid-rows-[minmax(0,1fr)_4rem]',
  four: 'h-49.5 grid-rows-[minmax(0,1fr)_4rem]',
} as const;

const SOFT_CLASS =
  'bg-foreground/10 not-data-disabled:not-data-pending:hover:bg-foreground/15';

const WRITING = 'Writing it down…';

const SENDING = 'Sending…';

const once = (act: () => void) => (event: MouseEvent) => {
  if (event.detail < 2) act();
};

const keepFocus = (event: MouseEvent) => event.preventDefault();

const listeningLine = (preparing: number | null) =>
  preparing === null
    ? 'Listening…'
    : `Listening… Getting ready to write, ${Math.round(preparing * 100)}%`;

const busyLine = (face: Face, isSending: boolean) => {
  if (face === 'Finishing') return isSending ? SENDING : WRITING;
  return face === 'Rewriting' ? WRITING : null;
};

export function Bar({
  face,
  isShown,
  isNew,
  canTalk,
  canSend,
  isSending,
  text,
  sure,
  draft,
  preparing,
  talkId,
  choices,
  on,
}: {
  readonly face: Face;
  readonly isShown: boolean;
  readonly isNew: boolean;
  readonly canTalk: boolean;
  readonly canSend: boolean;
  readonly isSending: boolean;
  readonly text: string;
  readonly sure: string;
  readonly draft: string;
  readonly preparing: number | null;
  readonly talkId: string | null;
  readonly choices: ReactNode;
  readonly on: {
    readonly talk: () => void;
    readonly accept: () => void;
    readonly drop: () => void;
    readonly again: () => void;
    readonly type: (text: string) => void;
    readonly send: () => void;
  };
}) {
  const [isTyping, setTyping] = useState(false);
  const [isLong, setLong] = useState(false);
  const [wantsMore, setMore] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const isWritten = face === 'Empty' || face === 'Words';
  const isHearing = face === 'Talking';
  const isBig = isWritten ? isTyping && isLong : wantsMore;
  const isTall = isTyping || face !== 'Empty';
  const busy = busyLine(face, isSending);

  useEffect(() => {
    if (isShown) return;
    field.current?.blur();
    setTyping(false);
  }, [isShown]);
  useEffect(() => {
    if (isWritten) setMore(false);
  }, [isWritten]);
  useEffect(() => {
    if (!wantsMore) return;
    const shrink = ({ target }: PointerEvent) => {
      if (target instanceof Node && box.current?.contains(target) === false)
        setMore(false);
    };
    document.addEventListener('pointerdown', shrink);
    return () => document.removeEventListener('pointerdown', shrink);
  }, [wantsMore]);

  return (
    <div
      ref={box}
      className={cn(BOX_CLASS, SIZES[isBig ? 'four' : isTall ? 'two' : 'one'])}
    >
      <p role="status" className="sr-only">
        {isHearing ? 'Listening' : busy}
      </p>
      <TextBox
        isTall={isTall}
        isBig={isBig}
        text={isWritten ? text : `${sure} ${draft}`}
      >
        {isWritten ? (
          <Field
            field={field}
            isNew={isNew}
            text={text}
            isBig={isBig}
            onType={on.type}
            onFocused={setTyping}
            onLong={setLong}
          />
        ) : (
          <Words
            sure={sure}
            draft={draft}
            waiting={isHearing ? listeningLine(preparing) : ''}
            isBig={isBig}
            onPress={() => setMore(!wantsMore)}
          />
        )}
      </TextBox>
      <div
        className={cn(
          'flex min-w-0 items-center gap-1 py-2 pr-2',
          isTall && 'col-span-2 row-start-2 pl-2',
        )}
        onMouseDown={keepFocus}
      >
        {isWritten ? (
          <div
            className="flex min-w-0 flex-1 items-center"
            onClickCapture={() => field.current?.blur()}
          >
            {choices}
          </div>
        ) : (
          <Round label="Throw away" onPress={on.drop}>
            <XIcon aria-hidden />
          </Round>
        )}
        {isHearing && <Dots talkId={talkId} />}
        {!isWritten && !isHearing && (
          <p className="min-w-0 flex-1 truncate px-2 text-label text-muted-foreground">
            {busy}
          </p>
        )}
        {isHearing && (
          <Round
            label="Accept"
            isMain={!canSend}
            haptic="none"
            onPress={once(() => {
              feedback('press', 'success');
              on.accept();
            })}
          >
            <CheckIcon aria-hidden />
          </Round>
        )}
        {isWritten && canTalk && (
          <Button
            type="button"
            variant={face === 'Empty' ? 'primary' : 'ghost'}
            haptic="firm"
            className={cn(
              'h-12 shrink-0 gap-1.5 rounded-full text-control [&_svg]:size-5',
              face === 'Empty' ? 'px-5' : `px-4 ${SOFT_CLASS}`,
            )}
            aria-label={isNew ? 'Talk' : 'Talk in this chat'}
            onClick={once(on.talk)}
          >
            <MicIcon aria-hidden />
            Talk
          </Button>
        )}
        {face === 'Unwritten' && (
          <Button
            type="button"
            className="h-12 shrink-0 rounded-full px-5 text-control"
            onClick={on.again}
          >
            Try again
          </Button>
        )}
        {canSend && (
          <Round
            label={isNew ? 'Start a chat' : 'Send reply'}
            isMain
            haptic="none"
            onPress={once(on.send)}
          >
            <ArrowUpIcon aria-hidden />
          </Round>
        )}
      </div>
    </div>
  );
}

function Dots({ talkId }: { readonly talkId: string | null }) {
  const { talk } = useTalking();
  const mine = talkId !== null && talk?.talkId === talkId ? talk : null;
  return (
    <div className="relative h-12 min-w-0 flex-1">
      <VoiceField
        wave={mine?.wave ?? null}
        ms={mine?.ms ?? 0}
        isHearing={talkId !== null}
        left={6}
        right={6}
      />
    </div>
  );
}

function Round({
  label,
  isMain = false,
  haptic = 'light',
  onPress,
  children,
}: {
  readonly label: string;
  readonly isMain?: boolean;
  readonly haptic?: 'light' | 'firm' | 'none';
  readonly onPress: (event: MouseEvent) => void;
  readonly children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={isMain ? 'primary' : 'ghost'}
      size="icon"
      haptic={haptic}
      className={cn(
        'size-12 shrink-0 rounded-full [&_svg]:size-5',
        !isMain && SOFT_CLASS,
      )}
      aria-label={label}
      onClick={onPress}
    >
      {children}
    </Button>
  );
}
