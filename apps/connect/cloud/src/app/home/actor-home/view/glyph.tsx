import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { router } from '../../../logic/shared/index.ts';
import { PluginIcon } from '../../../view/shared/index.ts';

export function PluginGlyph({ plugin }: { readonly plugin: string }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground"
    >
      <PluginIcon plugin={plugin} className="size-5" />
    </span>
  );
}

export function AvatarLink({ initial }: { readonly initial: string }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Settings"
      render={<Router.Link to={router.Settings()} />}
    >
      <span
        aria-hidden
        className="grid size-7 place-items-center rounded-full bg-muted text-caption font-semibold ring-1 ring-border ring-inset"
      >
        {initial}
      </span>
    </Button>
  );
}
