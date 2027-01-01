import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import { ComposerTextarea } from '@kestack/web-platform/ui/blocks/chat';
import { cn } from '@kestack/web-platform/ui/foundations';
import { SCROLLER_CLASS } from './text-box.tsx';
import { usePinned } from './use-pinned.ts';

const TWO_LINES_PX = 82;

const ONE_LINE_HINT_CLASS =
  'placeholder-shown:overflow-hidden placeholder-shown:whitespace-nowrap';

const heightOfText = (field: HTMLTextAreaElement) => {
  field.style.height = '0px';
  const height = field.scrollHeight;
  field.style.height = '';
  return height;
};

export function Field({
  field,
  isNew,
  text,
  isBig,
  onType,
  onFocused,
  onLong,
}: {
  readonly field: RefObject<HTMLTextAreaElement | null>;
  readonly isNew: boolean;
  readonly text: string;
  readonly isBig: boolean;
  readonly onType: (text: string) => void;
  readonly onFocused: (isFocused: boolean) => void;
  readonly onLong: (isLong: boolean) => void;
}) {
  useLayoutEffect(() => {
    if (field.current !== null)
      onLong(text !== '' && heightOfText(field.current) > TWO_LINES_PX);
  }, [field, text, onLong]);
  useLayoutEffect(() => () => onFocused(false), [onFocused]);
  usePinned(field, text, isBig);
  return (
    <ComposerTextarea
      ref={field}
      data-scroller=""
      aria-label={isNew ? 'Ask the Assistant' : 'Reply'}
      placeholder={isNew ? 'Ask anything' : 'Reply'}
      className={cn(SCROLLER_CLASS, ONE_LINE_HINT_CLASS)}
      value={text}
      onChange={(event) => onType(event.currentTarget.value)}
      onFocus={() => onFocused(true)}
      onBlur={() => onFocused(false)}
    />
  );
}
