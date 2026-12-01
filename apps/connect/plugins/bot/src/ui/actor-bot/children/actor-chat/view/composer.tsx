import { useEffect, useId, useRef } from 'react';
import { ArrowUpIcon, SquareIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Textarea } from '@kestack/web-platform/ui/components/input';
import { PROMPT_MAX } from '@kestack/connect-plugin-bot/api';
import { COARSE, useMedia } from '../../../view/shared/index.ts';

type ComposerProps = {
  readonly running: boolean;
  readonly sending: boolean;
  readonly stopping: boolean;
  readonly reason: string | null;
  readonly delivered: string | null;
  readonly onSend: (id: string, text: string) => void;
  readonly onStop: () => void;
};

export function Composer(props: ComposerProps) {
  const id = useId();
  const coarse = useMedia(COARSE);
  const field = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<{ id: string; text: string } | null>(null);
  const closed = props.reason !== null;
  useEffect(() => {
    if (!matchMedia(COARSE).matches) field.current?.focus();
  }, []);
  useEffect(() => {
    const sent = pending.current;
    if (sent === null || sent.id !== props.delivered) return;
    pending.current = null;
    if (field.current?.value === sent.text) field.current.value = '';
  }, [props.delivered]);
  return (
    <form
      data-zone-gesture="disabled"
      onSubmit={(event) => {
        event.preventDefault();
        if (props.sending || props.running || closed) return;
        const text = String(
          new FormData(event.currentTarget).get('text') ?? '',
        );
        if (text.trim() === '') return;
        const sent = { id: crypto.randomUUID(), text };
        pending.current = sent;
        props.onSend(sent.id, sent.text);
      }}
      className="relative shrink-0 bg-background pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-3 before:bg-linear-to-t before:from-background before:to-transparent before:content-['']"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-1.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/screen:px-8">
        <div className="flex items-end gap-1 rounded-3xl border border-input bg-background p-1.5 transition-[border-color] duration-150 focus-within:border-ring has-disabled:bg-muted/40">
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
            disabled={closed}
            enterKeyHint={coarse ? 'enter' : 'send'}
            placeholder={
              props.running ? 'Claude is answering…' : 'Message Claude'
            }
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing)
                return;
              const always = event.metaKey || event.ctrlKey;
              if (!always && (event.shiftKey || matchMedia(COARSE).matches))
                return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
            className="max-h-48 min-h-control flex-1 resize-none border-0 bg-transparent text-body shadow-none [field-sizing:content] focus-visible:outline-none disabled:bg-transparent"
          />
          {props.running ? (
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Stop Claude"
              disabled={props.stopping || closed}
              onClick={props.onStop}
            >
              <SquareIcon aria-hidden className="fill-current" />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              aria-label="Send message"
              disabled={props.sending || closed}
              onMouseDown={(event) => event.preventDefault()}
            >
              <ArrowUpIcon aria-hidden />
            </Button>
          )}
        </div>
        {closed && (
          <p className="text-center text-caption text-pretty text-muted-foreground">
            {props.reason}
          </p>
        )}
      </div>
    </form>
  );
}
