import { EllipsisIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';

const HOW = {
  rebuild: { rebuild: true, keepOpen: false },
  'keep-open': { rebuild: false, keepOpen: true },
} as const;

export function PlayMenu({
  name,
  onPlay,
}: {
  readonly name: string;
  readonly onPlay: (how: {
    readonly rebuild: boolean;
    readonly keepOpen: boolean;
  }) => void;
}) {
  return (
    <Menu
      onAction={(action) => {
        if (action === 'rebuild' || action === 'keep-open') onPlay(HOW[action]);
      }}
    >
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`More for ${name}`}
            className="text-muted-foreground"
          />
        }
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent>
        <MenuItem value="rebuild">Build and play</MenuItem>
        <MenuItem value="keep-open">Play and keep open</MenuItem>
      </MenuContent>
    </Menu>
  );
}
