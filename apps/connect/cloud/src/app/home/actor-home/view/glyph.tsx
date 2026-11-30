import { BlocksIcon, ListChecksIcon, MessageSquareIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/routing';
import { router } from '../../../logic/shared/index.ts';

const ICONS: Readonly<Record<string, typeof ListChecksIcon>> = {
  todos: ListChecksIcon,
  bot: MessageSquareIcon,
};

export function PluginGlyph({ plugin }: { readonly plugin: string }) {
  const Icon = ICONS[plugin] ?? BlocksIcon;
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground"
    >
      <Icon className="size-5" />
    </span>
  );
}

export function AvatarLink({ initial }: { readonly initial: string }) {
  return (
    <Router.Link
      to={router.Settings()}
      aria-label="Settings"
      className="grid size-11 place-items-center rounded-lg transition-colors duration-150 ease-out select-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring active:bg-accent"
    >
      <span className="grid size-7.5 place-items-center rounded-full bg-muted text-caption font-semibold text-foreground ring-1 ring-border ring-inset">
        {initial}
      </span>
    </Router.Link>
  );
}
