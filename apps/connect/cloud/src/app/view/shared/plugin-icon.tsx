import {
  BlocksIcon,
  FilmIcon,
  ListChecksIcon,
  type LucideIcon,
  MessageSquareIcon,
  SquareTerminalIcon,
} from 'lucide-react';

const HOSTED: Readonly<Record<string, LucideIcon>> = {
  todos: ListChecksIcon,
  bot: MessageSquareIcon,
  code: SquareTerminalIcon,
  video: FilmIcon,
};

export function PluginIcon({
  plugin,
  className,
}: {
  readonly plugin: string | null;
  readonly className?: string;
}) {
  const Icon = (plugin === null ? null : HOSTED[plugin]) ?? BlocksIcon;
  return <Icon aria-hidden className={className} />;
}
