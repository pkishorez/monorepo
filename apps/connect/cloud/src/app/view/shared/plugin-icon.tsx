import {
  BlocksIcon,
  FilmIcon,
  ListChecksIcon,
  MessageSquareIcon,
} from 'lucide-react';

const ICONS: Readonly<Record<string, typeof ListChecksIcon>> = {
  todos: ListChecksIcon,
  bot: MessageSquareIcon,
  video: FilmIcon,
};

export function PluginIcon({
  plugin,
  className,
}: {
  readonly plugin: string;
  readonly className?: string;
}) {
  const Icon = ICONS[plugin] ?? BlocksIcon;
  return <Icon aria-hidden className={className} />;
}
