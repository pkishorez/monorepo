import { EllipsisIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';

export function PlayMenu({
  name,
  onRebuild,
  children,
}: {
  readonly name: string;
  readonly onRebuild: () => void;
  readonly children: string;
}) {
  return (
    <Menu onAction={onRebuild}>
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
        <MenuItem value="rebuild">{children}</MenuItem>
      </MenuContent>
    </Menu>
  );
}
