import {
  THEME_ATTRIBUTE,
  TOKEN_GROUPS,
} from '@kestack/web-platform/ui/foundations';
import type {
  Theme,
  TokenGroup as Group,
} from '@kestack/web-platform/ui/foundations';
import { useShownTheme } from '../../../shared/panel/index.ts';
import { SwatchCard } from './swatch-card.tsx';
import { Value } from './value.tsx';

/*
 * One group of the new UI's tokens, by its title in the token list: what the
 * group is for, then its colors on a panel drawn in the theme the page
 * shows, so each color sits on that theme's own page. Charts are one row
 * of five; the corner size is drawn as corners.
 */

function Series({
  group,
  theme,
}: {
  readonly group: Group;
  readonly theme: Theme;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-background">
      <ol className="grid grid-cols-2 sm:grid-cols-5">
        {group.swatches.map((swatch) => (
          <li key={swatch.token} className="min-w-0">
            <div
              className="h-28"
              style={{ background: `var(--${swatch.token})` }}
            />
            <div className="space-y-0.5 p-3 font-mono text-[11px]">
              <p className="truncate font-sans text-sm font-semibold">
                {swatch.title}
              </p>
              <p className="truncate text-foreground">{`bg-${swatch.token}`}</p>
              <p className="flex min-w-0">
                <Value name={swatch.token} theme={theme} />
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Radius({
  group,
  theme,
}: {
  readonly group: Group;
  readonly theme: Theme;
}) {
  const swatch = group.swatches[0]!;
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap gap-4">
        {(
          ['rounded-sm', 'rounded-md', 'rounded-lg', 'rounded-xl'] as const
        ).map((size) => (
          <div key={size} className="space-y-1.5 text-center">
            <div className={`size-14 border border-border bg-muted ${size}`} />
            <p className="font-mono text-[10px] text-muted-foreground">
              {size}
            </p>
          </div>
        ))}
      </div>
      <div className="space-y-1 sm:max-w-56 sm:text-right">
        <p className="text-sm text-muted-foreground">{swatch.what}</p>
        <p className="flex justify-end gap-2 font-mono text-[11px]">
          <span>--radius</span>
          <Value name="radius" theme={theme} />
        </p>
      </div>
    </div>
  );
}

const columns = (count: number) =>
  count === 1
    ? ''
    : count === 2
      ? 'sm:grid-cols-2'
      : 'sm:grid-cols-2 lg:grid-cols-3';

export function TokenGroup({ title }: { readonly title: string }) {
  const theme = useShownTheme();
  const group = TOKEN_GROUPS.find((entry) => entry.title === title);
  if (!group) throw new Error(`No token group is called ${title}.`);
  return (
    <div className="my-5 space-y-3">
      <p className="text-sm text-muted-foreground">{group.about}</p>
      <div
        {...{ [THEME_ATTRIBUTE]: theme }}
        className="rounded-2xl border border-border bg-background p-3 text-foreground"
      >
        {group.kind === 'series' ? (
          <Series group={group} theme={theme} />
        ) : group.kind === 'radius' ? (
          <Radius group={group} theme={theme} />
        ) : (
          <div className={`grid gap-3 ${columns(group.swatches.length)}`}>
            {group.swatches.map((swatch) => (
              <SwatchCard
                key={swatch.token}
                swatch={swatch}
                kind={group.kind}
                theme={theme}
                wide={group.swatches.length === 1}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
