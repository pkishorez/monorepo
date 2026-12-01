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
