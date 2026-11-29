import { THEME_DEFINITIONS } from '@kestack/web-platform/ui-v2/foundations';
import type { Theme, TokenName } from '@kestack/web-platform/ui-v2/foundations';

/*
 * A token's value in a theme, in small print: the color matters more than
 * its numbers. Read from the theme's own data, so it is in the page as
 * drawn on the server.
 */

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
