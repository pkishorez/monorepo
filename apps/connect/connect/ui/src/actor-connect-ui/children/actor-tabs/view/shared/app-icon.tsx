import {
  ActivityIcon,
  BoxIcon,
  CheckIcon,
  LibraryIcon,
  NotebookIcon,
  SproutIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ListGlyph } from '@kestack/web-platform/ui/blocks/list';

const ICONS: Readonly<Record<string, LucideIcon>> = {
  activity: ActivityIcon,
  check: CheckIcon,
  library: LibraryIcon,
  notebook: NotebookIcon,
  sprout: SproutIcon,
};

export function AppIcon({ icon }: { readonly icon: string }) {
  const Icon = ICONS[icon] ?? BoxIcon;
  return <Icon aria-hidden />;
}

export function AppGlyph({ icon }: { readonly icon: string }) {
  return (
    <ListGlyph>
      <AppIcon icon={icon} />
    </ListGlyph>
  );
}
