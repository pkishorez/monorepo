import { useRef } from 'react';
import { ComposerTextarea } from '@kestack/web-platform/ui/blocks/chat';
import { SCROLLER_CLASS } from './text-box.tsx';
import { usePinned } from './use-pinned.ts';

export function Field({
  isNew,
  isOff,
  text,
  isBig,
  onType,
}: {
  readonly isNew: boolean;
  readonly isOff: boolean;
  readonly text: string;
  readonly isBig: boolean;
  readonly onType: (text: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  usePinned(field, text, isBig);
  return (
    <ComposerTextarea
      ref={field}
      data-scroller=""
      aria-label={isNew ? 'Ask the Assistant' : 'Reply'}
      placeholder={isNew ? 'Ask anything…' : 'Reply…'}
      className={SCROLLER_CLASS}
      disabled={isOff}
      value={text}
      onChange={(event) => onType(event.currentTarget.value)}
    />
  );
}
