import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import type { FlowsShape } from '../shape.ts';

export function Autoplay({
  model,
  send,
}: Pick<ViewPropsOf<typeof FlowsShape>, 'model' | 'send'>) {
  return (
    <label className="flex h-11 cursor-pointer items-center gap-2 text-label pointer-fine:h-9">
      Autoplay
      <Switch
        aria-label="Autoplay"
        checked={model.isAutoplay}
        onCheckedChange={(isOn) => send({ _tag: 'AutoplayTurned', isOn })}
      />
    </label>
  );
}
