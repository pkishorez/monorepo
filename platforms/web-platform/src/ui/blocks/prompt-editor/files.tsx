import { PaperclipIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Button } from '../../components/button/index.ts';
import { HIDDEN_CLASS } from './styles.ts';

const FIELD =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

const inOtherField = (target: EventTarget | null, host: Element | null) =>
  target instanceof Element &&
  target.closest(FIELD) !== null &&
  !(host?.contains(target) ?? false);

const within = (target: EventTarget | null, host: Element | null) =>
  target instanceof Node && (host?.contains(target) ?? false);

type Takers = {
  readonly files: () => ((files: ReadonlyArray<File>) => void) | null;
  readonly text: (text: string) => void;
};

export function useTransfers({
  host,
  wholePage,
  files,
  text,
}: {
  readonly host: RefObject<HTMLElement | null>;
  readonly wholePage: boolean;
} & Takers): boolean {
  const [dropping, setDropping] = useState(false);
  const latest = useRef({ wholePage, files, text });
  latest.current = { wholePage, files, text };

  useEffect(() => {
    const takesFiles = () => latest.current.files() !== null;
    const lands = (event: Event) =>
      within(event.target, host.current) ||
      (latest.current.wholePage && !inOtherField(event.target, host.current));
    const take = (data: DataTransfer | null) => {
      if (data === null) return false;
      const given = [...data.files];
      const to = latest.current.files();
      if (given.length > 0) {
        if (to === null) return false;
        to(given);
        return true;
      }
      const words = data.getData('text/plain');
      if (words === '') return false;
      latest.current.text(words);
      return true;
    };

    const over = (event: DragEvent) => {
      const types = event.dataTransfer?.types ?? [];
      const carriesFiles = types.includes('Files') && takesFiles();
      const outside = !within(event.target, host.current);
      if (!lands(event)) return setDropping(false);
      if (carriesFiles) setDropping(true);
      if (carriesFiles || (outside && types.includes('text/plain'))) {
        event.preventDefault();
        if (event.dataTransfer !== null) event.dataTransfer.dropEffect = 'copy';
      }
    };
    const leave = (event: DragEvent) => {
      if (
        event.relatedTarget === null ||
        (!latest.current.wholePage &&
          !within(event.relatedTarget, host.current))
      )
        setDropping(false);
    };
    const drop = (event: DragEvent) => {
      setDropping(false);
      if (within(event.target, host.current) || !lands(event)) return;
      if (take(event.dataTransfer)) event.preventDefault();
    };
    const paste = (event: ClipboardEvent) => {
      if (
        !latest.current.wholePage ||
        within(event.target, host.current) ||
        inOtherField(event.target, host.current)
      )
        return;
      if (take(event.clipboardData)) event.preventDefault();
    };
    const end = () => setDropping(false);

    document.addEventListener('dragover', over, true);
    document.addEventListener('dragleave', leave, true);
    document.addEventListener('drop', drop, true);
    document.addEventListener('dragend', end, true);
    document.addEventListener('paste', paste, true);
    return () => {
      document.removeEventListener('dragover', over, true);
      document.removeEventListener('dragleave', leave, true);
      document.removeEventListener('drop', drop, true);
      document.removeEventListener('dragend', end, true);
      document.removeEventListener('paste', paste, true);
    };
  }, [host]);

  return dropping;
}

export type PromptAttachProps = {
  /** Where the picked files go. */
  readonly onFiles: (files: ReadonlyArray<File>) => void;
  /** What a screen reader calls the button. */
  readonly label?: string;
  /** The kinds of file it offers, as an input's `accept`: `image/*`. */
  readonly accept?: string;
  readonly disabled?: boolean;
};

/**
 * The paperclip: a button, for the Composer's chips, that picks files
 * and hands them on, as a paste or a drop does.
 */
export function PromptAttach({
  onFiles,
  label = 'Attach files',
  accept,
  disabled = false,
}: PromptAttachProps) {
  const input = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <PaperclipIcon aria-hidden />
      </Button>
      <input
        ref={input}
        type="file"
        multiple
        accept={accept}
        tabIndex={-1}
        aria-hidden
        className={HIDDEN_CLASS}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
    </>
  );
}
