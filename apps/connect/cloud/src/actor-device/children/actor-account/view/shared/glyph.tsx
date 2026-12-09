import {
  ClapperboardIcon,
  ListChecksIcon,
  MessageCircleIcon,
  SquareTerminalIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';

const ICONS: Readonly<Record<string, LucideIcon>> = {
  todos: ListChecksIcon,
  bot: MessageCircleIcon,
  code: SquareTerminalIcon,
  video: ClapperboardIcon,
};

export function Glyph({
  plugin,
  title,
  local,
}: {
  readonly plugin: string;
  readonly title: string;
  readonly local: boolean;
}) {
  const Icon = local ? undefined : ICONS[plugin];
  return Icon ? (
    <Icon aria-hidden />
  ) : (
    <span
      aria-hidden
      className="grid size-5 place-items-center rounded-md text-[12px] leading-none font-semibold shadow-[inset_0_0_0_1.5px_currentColor]"
    >
      {(title.trim() || plugin).charAt(0).toUpperCase()}
    </span>
  );
}

export function GlyphTile({
  plugin,
  title,
  local,
  muted = false,
}: {
  readonly plugin: string;
  readonly title: string;
  readonly local: boolean;
  readonly muted?: boolean;
}) {
  return (
    <span
      data-list-lead
      className={cn(
        'grid size-9 shrink-0 place-items-center self-center rounded-lg bg-muted [&_svg]:size-5',
        muted ? 'text-muted-foreground' : 'text-foreground',
      )}
    >
      <Glyph plugin={plugin} title={title} local={local} />
    </span>
  );
}
