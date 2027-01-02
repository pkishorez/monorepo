import { XIcon } from 'lucide-react';
import { VoiceField } from '@kestack/web-platform/ui/blocks/voice-field';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import type { TalkNow } from '../../shared/index.ts';
import { useTalking } from './talking.tsx';

const timeLine = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${`${seconds % 60}`.padStart(2, '0')}`;
};

const COMES_CLASS =
  'origin-bottom transition-[translate,scale,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:starting:translate-y-14 motion-safe:starting:scale-x-140 motion-safe:starting:scale-y-120 starting:opacity-0';

export function Pill({
  isHere,
  onOpen,
}: {
  readonly isHere: (talk: TalkNow) => boolean;
  readonly onOpen: (talk: TalkNow) => void;
}) {
  const { talk, onDrop } = useTalking();
  if (talk === null || talk.isDropped || isHere(talk)) return null;
  const { title, ms, wave } = talk;
  return (
    <div
      role="group"
      aria-label="Recording"
      className={`pointer-events-auto mx-auto flex h-12 w-fit items-center rounded-full bg-popover pr-0.5 text-popover-foreground shadow-popup border-(length:--hairline) border-border ${COMES_CLASS}`}
    >
      <Pressable
        haptic="light"
        aria-label={`Recording in ${title}, go back`}
        className="flex h-full items-center gap-2 rounded-full pl-2 [--press-weight:3]"
        onClick={() => onOpen(talk)}
      >
        <span className="relative h-full w-24">
          <VoiceField
            wave={wave}
            ms={ms}
            isHearing={ms > 0}
            left={4}
            right={4}
          />
        </span>
        <span className="max-w-32 truncate text-label font-medium">
          {title}
        </span>
        <span className="text-label font-normal text-muted-foreground tabular-nums">
          {ms > 0 ? timeLine(ms) : 'Starting…'}
        </span>
      </Pressable>
      <Button
        variant="ghost"
        size="icon"
        haptic="light"
        aria-label="Throw the recording away"
        className="size-11 rounded-full text-muted-foreground"
        onClick={onDrop}
      >
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}
