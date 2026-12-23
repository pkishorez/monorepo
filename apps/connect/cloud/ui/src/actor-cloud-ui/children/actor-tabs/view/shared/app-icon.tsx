import { BoxIcon, CheckIcon, LibraryIcon, NotebookIcon } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const ICONS: Readonly<Record<string, LucideIcon>> = {
  check: CheckIcon,
  library: LibraryIcon,
  notebook: NotebookIcon,
};

export function AppIcon({ icon }: { readonly icon: string }) {
  const Icon = ICONS[icon] ?? BoxIcon;
  return <Icon aria-hidden />;
}

export function AppGlyph({ icon }: { readonly icon: string }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-control bg-foreground/7 [&_svg]:size-5">
      <AppIcon icon={icon} />
    </span>
  );
}
