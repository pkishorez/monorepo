import { PauseIcon, PlayIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { VideoShape } from '../shape.ts';

export function PlayButton({
  model: { source, playing },
  send,
}: Pick<ViewPropsOf<typeof VideoShape>, 'model' | 'send'>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={playing ? 'Pause' : 'Play'}
      disabled={source === null}
      onClick={() => send({ _tag: 'PlayToggled' })}
    >
      {playing ? <PauseIcon aria-hidden /> : <PlayIcon aria-hidden />}
    </Button>
  );
}
