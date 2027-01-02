import { useEffect, useId, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { ArrowUpIcon, CheckIcon, MicIcon, PlusIcon, XIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { VoiceField } from '@kestack/web-platform/ui/blocks/voice-field';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn, feedback } from '@kestack/web-platform/ui/foundations';
import { useTalking } from '../../../../../view/shared/index.ts';
import type { Face } from '../shared/index.ts';
import { Field } from './field.tsx';
import type { FileToSend } from '../../../../../../replica/index.ts';
import type { Arrived } from '../../../shared/index.ts';
import { Attached } from './files/attached.tsx';
import type { OnFile } from './files/attached.tsx';
import { Choose } from './files/choose.tsx';
import { Coming, MainSurface, Part, useMoves } from './moving.tsx';
import { TextBox } from './text-box.tsx';
import { Words } from './words.tsx';

const BOX_CLASS =
  '@container/bar relative grid h-16 grid-cols-[minmax(0,1fr)_auto] overflow-clip rounded-[2rem] bg-foreground/5 inset-ring-(length:--hairline) inset-ring-foreground/10';

const HEIGHTS = { one: 4, two: 9.125, four: 12.375 } as const;

const FILES_HEIGHT = 4.75;

const SOFT_CLASS =
  'bg-foreground/10 not-data-disabled:not-data-pending:hover:bg-foreground/15';

const MAIN_CLASS =
  'isolate bg-transparent not-data-disabled:not-data-pending:hover:bg-transparent';

const PILL_CLASS =
  'h-12 shrink-0 gap-1.5 rounded-full px-5 text-control [&_svg]:size-5';

const ADD_CLASS =
  'size-11 rounded-full text-muted-foreground transition-colors duration-150 pointer-fine:hover:bg-foreground/6 [&_svg]:size-5.5';

const STARTING = 'Starting…';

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

const waitingLine = (face: Face, preparing: number | null) => {
  if (face === 'Starting') return STARTING;
  return face === 'Talking' ? listeningLine(preparing) : '';
};

const busyLine = (face: Face, isSending: boolean, hasWords: boolean) => {
  if (face === 'Starting') return hasWords ? STARTING : null;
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
  isTyping,
  isUnfolded,
  sure,
  draft,
  preparing,
  talkId,
  files,
  arrived,
  onFile,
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
  readonly isTyping: boolean;
  readonly isUnfolded: boolean;
  readonly sure: string;
  readonly draft: string;
  readonly preparing: number | null;
  readonly talkId: string | null;
  readonly files: ReadonlyArray<FileToSend>;
  readonly arrived: Arrived;
  readonly onFile: OnFile;
  readonly choices: ReactNode;
  readonly on: {
    readonly add: (files: ReadonlyArray<File>) => void;
    readonly talk: () => void;
    readonly accept: () => void;
    readonly drop: () => void;
    readonly again: () => void;
    readonly type: (text: string) => void;
    readonly typing: (isOn: boolean) => void;
    readonly unfold: (isOn: boolean) => void;
    readonly send: () => void;
  };
}) {
  const [isLong, setLong] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const isWritten = face === 'Empty' || face === 'Words';
  const isHearing = face === 'Talking';
  const isStarting = face === 'Starting';
  const wasStarting = useRef(isStarting);
  const isBig = isWritten ? isTyping && isLong : isUnfolded;
  const hasFiles = files.length > 0;
  const isTall = isTyping || hasFiles || face !== 'Empty';
  const busy = busyLine(face, isSending, sure !== '');
  const look = [face, isTall, canTalk, canSend].join();
  const surface = useId();
  const { moves } = useMoves();

  useEffect(() => {
    if (wasStarting.current && isHearing) feedback('notice');
    wasStarting.current = isStarting;
  }, [isStarting, isHearing]);
  useEffect(() => {
    if (!isShown) field.current?.blur();
  }, [isShown]);
  const { unfold } = on;
  const isOpen = isUnfolded && !isWritten;
  useEffect(() => {
    if (!isOpen) return;
    const shrink = ({ target }: PointerEvent) => {
      if (target instanceof Node && box.current?.contains(target) === false)
        unfold(false);
    };
    document.addEventListener('pointerdown', shrink);
    return () => document.removeEventListener('pointerdown', shrink);
  }, [isOpen, unfold]);

  return (
    <motion.div
      ref={box}
      initial={false}
      animate={{
        height: `${HEIGHTS[isBig ? 'four' : isTall ? 'two' : 'one'] + (hasFiles ? FILES_HEIGHT : 0)}rem`,
      }}
      transition={moves}
      className={BOX_CLASS}
    >
      <p role="status" className="sr-only">
        {isHearing ? 'Listening' : isStarting ? 'Starting' : busy}
      </p>
      {hasFiles && (
        <Attached files={files} arrived={arrived} field={field} on={onFile} />
      )}
      <TextBox
        isLow={hasFiles}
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
            onFocused={on.typing}
            onLong={setLong}
          />
        ) : (
          <Words
            sure={sure}
            draft={draft}
            waiting={waitingLine(face, preparing)}
            isBig={isBig}
            onPress={() => unfold(!isUnfolded)}
          />
        )}
      </TextBox>
      <Coming>
        {isWritten && (
          <Part
            key="add"
            look={look}
            className="absolute bottom-2.5 left-1.5 z-1"
          >
            <Choose
              isMany
              label="Add files"
              className={ADD_CLASS}
              onChosen={on.add}
            >
              <PlusIcon aria-hidden />
            </Choose>
          </Part>
        )}
      </Coming>
      <div
        className={cn(
          'relative flex h-16 min-w-0 items-center gap-1 self-end py-2 pr-2',
          isTall && 'col-span-2',
          isTall && (isWritten ? 'pl-13' : 'pl-2'),
        )}
        onMouseDown={keepFocus}
      >
        <Coming>
          {isWritten ? (
            <Part
              key="choices"
              look={look}
              className="flex min-w-0 flex-1 items-center"
            >
              <div
                className="flex min-w-0 items-center"
                onClickCapture={() => field.current?.blur()}
              >
                {choices}
              </div>
            </Part>
          ) : (
            <Part key="drop" look={look}>
              <Round label="Throw away" onPress={on.drop}>
                <XIcon aria-hidden />
              </Round>
            </Part>
          )}
          {isHearing && (
            <Part
              key="dots"
              look={look}
              grows
              className="relative h-12 min-w-0 flex-1"
            >
              <Dots talkId={talkId} />
            </Part>
          )}
          {!isWritten && !isHearing && (
            <Part key="busy" look={look} className="min-w-0 flex-1">
              <p className="truncate px-2 text-label text-muted-foreground">
                {busy}
              </p>
            </Part>
          )}
          {(isHearing || isStarting) && (
            <Part key="accept" look={look}>
              <Round
                label="Accept"
                surface={
                  canSend ? null : <MainSurface id={surface} look={look} />
                }
                haptic="none"
                onPress={once(() => {
                  feedback('press', 'success');
                  on.accept();
                })}
              >
                <CheckIcon aria-hidden />
              </Round>
            </Part>
          )}
          {isWritten && canTalk && (
            <Part key="talk" look={look}>
              <Button
                type="button"
                variant={face === 'Empty' ? 'primary' : 'ghost'}
                haptic="firm"
                className={cn(
                  PILL_CLASS,
                  face === 'Empty' ? MAIN_CLASS : SOFT_CLASS,
                )}
                aria-label={isNew ? 'Talk' : 'Talk in this chat'}
                onClick={once(on.talk)}
              >
                {face === 'Empty' && <MainSurface id={surface} look={look} />}
                <MicIcon aria-hidden />
                Talk
              </Button>
            </Part>
          )}
          {face === 'Unwritten' && (
            <Part key="again" look={look}>
              <Button
                type="button"
                className={cn(PILL_CLASS, MAIN_CLASS)}
                onClick={on.again}
              >
                <MainSurface id={surface} look={look} />
                Try again
              </Button>
            </Part>
          )}
          {canSend && (
            <Part key="send" look={look}>
              <Round
                label={isNew ? 'Start a chat' : 'Send reply'}
                surface={<MainSurface id={surface} look={look} />}
                haptic="none"
                onPress={once(on.send)}
              >
                <ArrowUpIcon aria-hidden />
              </Round>
            </Part>
          )}
        </Coming>
      </div>
    </motion.div>
  );
}

function Dots({ talkId }: { readonly talkId: string | null }) {
  const { talk } = useTalking();
  const mine = talkId !== null && talk?.talkId === talkId ? talk : null;
  return (
    <VoiceField
      wave={mine?.wave ?? null}
      ms={mine?.ms ?? 0}
      isHearing={talkId !== null}
      left={6}
      right={6}
    />
  );
}

function Round({
  label,
  surface = null,
  haptic = 'light',
  onPress,
  children,
}: {
  readonly label: string;
  readonly surface?: ReactNode;
  readonly haptic?: 'light' | 'firm' | 'none';
  readonly onPress: (event: MouseEvent) => void;
  readonly children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={surface === null ? 'ghost' : 'primary'}
      size="icon"
      haptic={haptic}
      className={cn(
        'size-12 shrink-0 rounded-full [&_svg]:size-5',
        surface === null ? SOFT_CLASS : MAIN_CLASS,
      )}
      aria-label={label}
      onClick={onPress}
    >
      {surface}
      {children}
    </Button>
  );
}
