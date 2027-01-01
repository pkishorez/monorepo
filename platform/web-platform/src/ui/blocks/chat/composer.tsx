import { Textarea as TextareaPrimitive } from '@ui-sdk/react/textarea';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { useCallback, useSyncExternalStore } from 'react';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { Button } from '../../components/button/index.ts';
import { cn } from '../../foundations/index.ts';
import { sendForm } from './send.ts';
import {
  ATTACHMENTS_CLASS,
  BOX_CLASS,
  BOX_ROW_CLASS,
  BOX_STACK_CLASS,
  CHIPS_CLASS,
  COMPOSER_CLASS,
  COMPOSER_COLUMN_CLASS,
  EDITOR_CLASS,
  EMPTY_SEND_CLASS,
  FOOT_CLASS,
  REASON_CLASS,
  TEXTAREA_CLASS,
} from './styles.ts';

const COARSE = '(pointer: coarse)';

const watchCoarse = (changed: () => void) => {
  const list = matchMedia(COARSE);
  list.addEventListener('change', changed);
  return () => list.removeEventListener('change', changed);
};

const useCoarse = () =>
  useSyncExternalStore(
    watchCoarse,
    useCallback(() => matchMedia(COARSE).matches, []),
    () => false,
  );

export type ComposerFrameProps = Omit<
  ComponentProps<'form'>,
  'onSubmit' | 'className'
> & {
  /** Sent, by the Enter key or a button that submits. */
  readonly onSend: (form: HTMLFormElement) => void;
  /** Places it. */
  readonly className?: string;
};

/**
 * Where a composer sits: at the foot of its screen, as wide as what is read above it.
 *
 * It rides on a phone's keyboard. For a composer of its own kind; `Composer`
 * is the usual one.
 */
export function ComposerFrame({
  onSend,
  className,
  children,
  ...props
}: ComposerFrameProps) {
  return (
    <form
      {...props}
      onSubmit={(event) => {
        event.preventDefault();
        onSend(event.currentTarget);
      }}
      data-keyboard-rides=""
      className={cn(COMPOSER_CLASS, className)}
    >
      <div className={COMPOSER_COLUMN_CLASS}>{children}</div>
    </form>
  );
}

export type ComposerProps = Omit<
  ComponentProps<'form'>,
  'onSubmit' | 'children' | 'className'
> & {
  /** Sent: the form, to read what the editor holds. */
  readonly onSend: (form: HTMLFormElement) => void;
  /** A reply is being written: Stop in place of Send. */
  readonly running?: boolean;
  readonly onStop?: () => void;
  /** Send can't be pressed now, as while the last message is on its way. */
  readonly sendDisabled?: boolean;
  /** Stop can't be pressed now, as once it has been. */
  readonly stopDisabled?: boolean;
  /** Nothing can be sent here, and `reason` says why, under the box. */
  readonly reason?: ReactNode;
  /** What is attached, over the editor. */
  readonly attachments?: ReactNode;
  /** Small choices about what is sent, in a row under the editor. */
  readonly chips?: ReactNode;
  /** What Send and Stop are called. */
  readonly sendLabel?: string;
  readonly stopLabel?: string;
  /** Places it. */
  readonly className?: string;
  /** The editor, such as a `ComposerTextarea`. */
  readonly children: ReactNode;
};

/** The composer: a box with an editor, its attachments and chips, and Send or Stop. */
export function Composer({
  onSend,
  running = false,
  onStop,
  sendDisabled = false,
  stopDisabled = false,
  reason,
  attachments,
  chips,
  sendLabel = 'Send message',
  stopLabel = 'Stop',
  className,
  children,
  ...props
}: ComposerProps) {
  const closed = reason !== undefined && reason !== null && reason !== false;
  const stacked = Boolean(chips) || Boolean(attachments);
  const button = running ? (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      aria-label={stopLabel}
      disabled={stopDisabled || closed}
      onClick={() => onStop?.()}
    >
      <SquareIcon aria-hidden className="fill-current" />
    </Button>
  ) : (
    <Button
      type="button"
      size="icon"
      aria-label={sendLabel}
      className={attachments ? '' : EMPTY_SEND_CLASS}
      disabled={sendDisabled || closed}
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        const form = event.currentTarget.closest('form');
        if (form !== null) sendForm(form);
      }}
    >
      <ArrowUpIcon aria-hidden />
    </Button>
  );
  return (
    <ComposerFrame
      {...props}
      onSend={(form) => {
        if (running || sendDisabled || closed) return;
        onSend(form);
        const focused = document.activeElement;
        if (
          matchMedia(COARSE).matches &&
          focused instanceof HTMLElement &&
          form.contains(focused)
        )
          focused.blur();
      }}
      {...(className === undefined ? {} : { className })}
    >
      <div
        data-composer-box=""
        className={cn(BOX_CLASS, stacked ? BOX_STACK_CLASS : BOX_ROW_CLASS)}
      >
        {attachments && <div className={ATTACHMENTS_CLASS}>{attachments}</div>}
        <div className={EDITOR_CLASS}>{children}</div>
        {stacked ? (
          <div className={FOOT_CLASS}>
            <div className={CHIPS_CLASS}>{chips}</div>
            {button}
          </div>
        ) : (
          button
        )}
      </div>
      {closed && <p className={REASON_CLASS}>{reason}</p>}
    </ComposerFrame>
  );
}

export type ComposerTextareaProps = Omit<
  ComponentProps<typeof TextareaPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the editor's own classes. */
  readonly className?: string;
};

/**
 * A plain editor for the composer: a textarea that grows with what is typed.
 *
 * Enter sends under a mouse and Shift+Enter starts a line; on a touch
 * screen Enter starts a line and the Send button sends; Cmd or Ctrl+Enter
 * always sends.
 */
export function ComposerTextarea({
  onKeyDown,
  className,
  ...props
}: ComposerTextareaProps) {
  const coarse = useCoarse();
  return (
    <TextareaPrimitive
      rows={1}
      autoComplete="off"
      enterKeyHint={coarse ? 'enter' : 'send'}
      {...props}
      className={cn(TEXTAREA_CLASS, className)}
      onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
        onKeyDown?.(event as never);
        if (event.defaultPrevented) return;
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        const always = event.metaKey || event.ctrlKey;
        if (!always && (event.shiftKey || matchMedia(COARSE).matches)) return;
        event.preventDefault();
        const form = event.currentTarget.form;
        if (form !== null) sendForm(form);
      }}
    />
  );
}
