import type { LucideIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';

export function IconAction({
  label,
  Icon,
  onPress,
}: {
  readonly label: string;
  readonly Icon: LucideIcon;
  readonly onPress: () => void;
}) {
  return (
    <Button
      variant="quiet"
      size="icon-sm"
      aria-label={label}
      title={label}
      onClick={onPress}
    >
      <Icon aria-hidden />
    </Button>
  );
}
