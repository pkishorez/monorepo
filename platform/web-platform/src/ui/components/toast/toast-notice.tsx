import { toast } from '@ui-sdk/react/toast';
import { useEffect, useEffectEvent, useRef } from 'react';

const TIME_TO_READ_MS = 5000;
const TIME_TO_ACT_MS = 8000;

export type ToastNoticeProps = {
  /** What it says, or `null` for nothing. */
  readonly title: string | null;
  /**
   * What it is about, such as the thing removed.
   *
   * Another one is a new toast, even when it says the same. While it is the
   * same one, new words change the toast in place. It is the title by default.
   */
  readonly about?: unknown;
  /** `error` marks it in red, and is felt as a `fail`; `success` is felt as `done`. */
  readonly type?: 'default' | 'success' | 'error';
  /** Whose `Toaster` draws it, for one of its own: `toast` by default. */
  readonly toaster?: typeof toast;
  /** Its one button, such as Undo, which gives the toast 3 seconds longer. */
  readonly action?: {
    readonly label: string;
    readonly onAction: () => void;
  } | null;
  /** The toast has left, however it did: forget here what it was about. */
  readonly onGone: () => void;
};

/**
 * A toast for what the app's state says, drawn like any other component.
 *
 * It shows once it has a title, for 5 seconds, or 8 with an action, and leaves
 * sooner when the title is `null` or its screen goes. Clear the state in
 * `onGone`, or coming back to the screen shows it again.
 */
export function ToastNotice({
  title,
  about = title,
  type = 'default',
  toaster = toast,
  action = null,
  onGone,
}: ToastNoticeProps) {
  const label = action?.label ?? null;
  const shown = useRef<{
    readonly id: string;
    readonly about: unknown;
    readonly label: string | null;
  } | null>(null);
  const act = useEffectEvent(() => action?.onAction());
  const leave = useEffectEvent(() => {
    shown.current = null;
    onGone();
  });

  useEffect(() => {
    const before = shown.current;
    if (title === null) {
      if (before === null) return;
      toaster.dismiss(before.id);
      leave();
      return;
    }
    const options = {
      type,
      duration: label === null ? TIME_TO_READ_MS : TIME_TO_ACT_MS,
      onDismiss: ({ reason }: { readonly reason: string }) => {
        if (reason !== 'imperative') leave();
      },
      ...(label === null ? {} : { action: { label, onAction: () => act() } }),
    };
    if (before !== null && before.about === about && before.label === label) {
      toaster(title, { ...options, id: before.id });
      return;
    }
    if (before !== null) toaster.dismiss(before.id);
    shown.current = { id: toaster(title, options), about, label };
  }, [title, about, type, label, toaster]);

  useEffect(
    () => () => {
      if (shown.current !== null) toaster.dismiss(shown.current.id);
      shown.current = null;
    },
    [toaster],
  );

  return null;
}
