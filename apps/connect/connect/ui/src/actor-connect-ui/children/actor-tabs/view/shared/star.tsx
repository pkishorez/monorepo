import { StarIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Star({
  model,
  isOn,
  onSwitch,
}: {
  readonly model: string;
  readonly isOn: boolean;
  readonly onSwitch: (isOn: boolean) => void;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      flush="end"
      haptic="light"
      aria-pressed={isOn}
      aria-label={`${model} in Favourites`}
      className={cn(
        'relative end-0.5 -my-2.5 text-muted-foreground [&_svg]:size-5',
        isOn && 'text-star hover:text-star! [&_svg]:fill-current',
      )}
      onClick={() => onSwitch(!isOn)}
    >
      <StarIcon aria-hidden />
    </Button>
  );
}
