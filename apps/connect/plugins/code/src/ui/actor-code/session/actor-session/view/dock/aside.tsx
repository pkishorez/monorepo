import { useRef } from 'react';
import { MessageCircleQuestionMarkIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Textarea } from '@kestack/web-platform/ui/components/input';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import type { AsideStep } from '../../logic/shared/index.ts';

export function AskAside({
  step,
  disabled,
  onOpen,
  onClose,
  onAsk,
}: {
  readonly step: AsideStep;
  readonly disabled: boolean;
  readonly onOpen: () => void;
  readonly onClose: () => void;
  readonly onAsk: (text: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const asking = step === 'asking';
  const ask = () => {
    const text = field.current?.value ?? '';
    if (text.trim() !== '') onAsk(text);
  };
  return (
    <Popover
      open={step !== 'closed'}
      onOpenChange={(open: boolean) => (open ? onOpen() : onClose())}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="quiet"
            size="xs"
            disabled={disabled}
            aria-label="Ask aside"
          />
        }
      >
        <MessageCircleQuestionMarkIcon aria-hidden />
        <span className="max-sm:hidden">Aside</span>
      </PopoverTrigger>
      <PopoverContent className="w-80">
        <PopoverTitle>Ask aside</PopoverTitle>
        <PopoverDescription>
          Answered from a copy of this Session. The agent never sees it, and the
          next send goes on as before.
        </PopoverDescription>
        <form
          className="flex flex-col gap-2 pt-3"
          onSubmit={(event) => {
            event.preventDefault();
            ask();
          }}
        >
          <Textarea
            ref={field}
            name="aside"
            aria-label="Your question aside"
            placeholder="What do you want to know?"
            rows={3}
            disabled={asking}
            autoFocus
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                ask();
              }
            }}
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={asking}>
              {asking && <Spinner label="Asking" />}
              {asking ? 'Asking' : 'Ask'}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
