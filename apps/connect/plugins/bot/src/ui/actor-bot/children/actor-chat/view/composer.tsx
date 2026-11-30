import { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Kbd } from '@kestack/web-platform/ui/components/kbd';
import { Textarea } from '@kestack/web-platform/ui/components/input';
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
      className="shrink-0 bg-background pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-end gap-1 rounded-2xl border border-input bg-background p-1.5 transition-[border-color] duration-150 focus-within:border-ring">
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
          className="max-h-48 min-h-10 flex-1 resize-none border-0 bg-transparent px-2.5 py-2 shadow-none [field-sizing:content] focus-visible:outline-none"
        />
        {props.running ? (
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Stop Claude"
            disabled={props.stopping}
            onClick={props.onStop}
            className="rounded-full"
          >
            <SquareIcon aria-hidden className="size-3.5 fill-current" />
          </Button>
        ) : (
          <Button
            type="submit"
            size="icon"
            aria-label="Send message"
            disabled={props.sending || !props.ready}
            className="rounded-full"
          >
            <ArrowUpIcon aria-hidden />
          </Button>
        )}
      </div>
      <p className="mt-1.5 hidden items-center gap-1 px-2 text-caption text-muted-foreground pointer-fine:flex">
        <Kbd>Enter</Kbd> sends, <Kbd keys="shift+enter" /> starts a new line.
      </p>
    </form>
  );
}
