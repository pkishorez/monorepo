import { useEffect, useRef } from 'react';
import { CheckIcon, MicIcon, XIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input, InputGroup } from '@kestack/web-platform/ui/components/input';
import { feedback } from '@kestack/web-platform/ui/foundations';
import type { Saying } from '../shared/index.ts';
import { Round, Wave } from '../../../view/shared/index.ts';

const FIELD_CLASS =
  'rounded-3xl bg-background inset-ring-(length:--hairline) inset-ring-foreground/12';

export function OwnWords({
  label,
  hint,
  text,
  isSecret,
  isOff,
  onType,
  onTalk,
}: {
  readonly label: string;
  readonly hint: string;
  readonly text: string;
  readonly isSecret: boolean;
  readonly isOff: boolean;
  readonly onType: (text: string) => void;
  readonly onTalk: (() => void) | null;
}) {
  return (
    <InputGroup className="mt-1.5 h-12 rounded-full bg-background pr-0.5 pl-4 pointer-fine:h-12">
      <Input
        aria-label={label}
        placeholder={hint}
        type={isSecret ? 'password' : 'text'}
        autoComplete="off"
        enterKeyHint="next"
        disabled={isOff}
        value={text}
        onChange={(event) => onType(event.currentTarget.value)}
      />
      {onTalk !== null && (
        <Button
          type="button"
          variant="ghost"
          className="h-11 rounded-full px-3.5 text-control text-foreground pointer-fine:h-11 [&_svg]:size-5"
          aria-label="Talk to answer"
          disabled={isOff}
          onClick={onTalk}
        >
          <MicIcon aria-hidden />
          Talk
        </Button>
      )}
    </InputGroup>
  );
}

export function Said({
  saying: { talkId, sure, draft, waiting, isEnding },
  onAccept,
  onDrop,
}: {
  readonly saying: Saying;
  readonly onAccept: () => void;
  readonly onDrop: () => void;
}) {
  const end = useRef<HTMLSpanElement>(null);
  const isHearing = talkId !== null;
  useEffect(() => {
    if (isHearing) feedback('notice');
  }, [isHearing]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [sure, draft]);
  return (
    <div className={`mt-1.5 flex flex-col ${FIELD_CLASS}`}>
      <p className="max-h-26 min-h-12 overflow-y-auto px-4 pt-3 pb-1 text-control [scrollbar-width:none]">
        {sure === '' && draft === '' ? (
          <span className="text-muted-foreground">{waiting}</span>
        ) : (
          <>
            {sure}
            <span className="text-foreground/45"> {draft}</span>
          </>
        )}
        <span ref={end} />
      </p>
      <p role="status" className="sr-only">
        {waiting}
      </p>
      <div className="flex items-center gap-1 p-1">
        <Round label="Throw away" onPress={onDrop}>
          <XIcon aria-hidden />
        </Round>
        <div className="relative h-12 min-w-0 flex-1">
          {isHearing && <Wave talkId={talkId} />}
        </div>
        {!isEnding && (
          <Round
            label="Accept"
            haptic="none"
            onPress={() => {
              feedback('press', 'success');
              onAccept();
            }}
          >
            <CheckIcon aria-hidden />
          </Round>
        )}
      </div>
    </div>
  );
}
