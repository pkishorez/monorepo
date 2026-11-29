import { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { Textarea } from '@kestack/web-platform/ui-deprecated/components/textarea';
import { PROMPT_MAX } from '../logic/shared/index.ts';

type ComposerProps = {
  readonly running: boolean;
  readonly sending: boolean;
  readonly stopping: boolean;
  readonly ready: boolean;
  readonly delivered: string | null;
  readonly onSend: (id: string, text: string) => void;
  readonly onStop: () => void;
};

const COARSE = '(pointer: coarse)';

const isCoarse = () => window.matchMedia(COARSE).matches;

const onPointerChange = (changed: () => void) => {
  const query = window.matchMedia(COARSE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

const useCoarsePointer = () =>
  useSyncExternalStore(onPointerChange, isCoarse, () => false);

export function Composer(props: ComposerProps) {
  const id = useId();
  const coarse = useCoarsePointer();
  const field = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<{ id: string; text: string } | null>(null);
  useEffect(() => {
    if (!isCoarse()) field.current?.focus();
  }, []);
  useEffect(() => {
    const sent = pending.current;
    if (sent === null || sent.id !== props.delivered) return;
    pending.current = null;
    if (field.current?.value === sent.text) field.current.value = '';
  }, [props.delivered]);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (props.sending || props.running || !props.ready) return;
        const text = String(
          new FormData(event.currentTarget).get('text') ?? '',
        );
        if (text.trim() === '') return;
        const sent = { id: crypto.randomUUID(), text };
        pending.current = sent;
        props.onSend(sent.id, sent.text);
      }}
      className="shrink-0 bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-end gap-1.5 rounded-xl border border-input bg-background p-1.5 shadow-xs transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
        <label htmlFor={id} className="sr-only">
          Message Claude
        </label>
        <Textarea
          ref={field}
          id={id}
          name="text"
          rows={1}
          maxLength={PROMPT_MAX}
          autoComplete="off"
          enterKeyHint={coarse ? 'enter' : 'send'}
          placeholder={
            props.running ? 'Claude is answering…' : 'Message Claude'
          }
          onKeyDown={(event) => {
            if (
              event.key !== 'Enter' ||
              event.shiftKey ||
              event.nativeEvent.isComposing ||
              isCoarse()
            )
              return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
          className="max-h-48 min-h-9 flex-1 resize-none border-0 bg-transparent px-2 py-1.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
        {props.running ? (
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Stop Claude"
            disabled={props.stopping}
            onClick={props.onStop}
            className="touch-manipulation pointer-coarse:size-11"
          >
            <SquareIcon aria-hidden className="size-3.5 fill-current" />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            aria-label="Send message"
            disabled={props.sending || !props.ready}
            className="touch-manipulation pointer-coarse:size-11"
          >
            <ArrowUpIcon aria-hidden />
          </Button>
        )}
      </div>
      <p className="mt-1.5 hidden px-2 text-xs text-muted-foreground pointer-fine:block">
        Enter sends. Shift+Enter starts a new line.
      </p>
    </form>
  );
}
