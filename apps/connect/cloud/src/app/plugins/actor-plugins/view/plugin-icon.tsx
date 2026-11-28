import {
  BlocksIcon,
  ListChecksIcon,
  MessageSquareIcon,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Readonly<Record<string, LucideIcon>> = {
  todos: ListChecksIcon,
  bot: MessageSquareIcon,
};

export function PluginIcon({ name }: { readonly name: string }) {
  const Icon = ICONS[name] ?? BlocksIcon;
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground"
    >
      <Icon className="size-5" />
    </span>
  );
}
