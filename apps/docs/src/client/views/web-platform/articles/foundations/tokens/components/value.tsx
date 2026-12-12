import { THEME_DEFINITIONS } from '@kestack/web-platform/ui/foundations';
import type { Theme, TokenName } from '@kestack/web-platform/ui/foundations';

export function Value({
  name,
  theme,
}: {
  readonly name: string;
  readonly theme: Theme;
}) {
  const definition = THEME_DEFINITIONS.find((entry) => entry.name === theme)!;
  return (
    <span className="truncate text-muted-foreground/80">
      {definition.values[name as TokenName]}
    </span>
  );
}
