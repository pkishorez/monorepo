import { Check, Moon, Sun, TreePine } from 'lucide-react';
import {
  CORNERS,
  THEME_DEFINITIONS,
} from '@kestack/web-platform/ui/foundations';
import { Panel, useShownTheme } from '../../../shared/panel/index.ts';

const ROUNDED = {
  control: 'rounded-control',
  surface: 'rounded-surface',
  inset: 'rounded-inset',
  card: 'rounded-card',
  sheet: 'rounded-sheet',
} as const;

const SAMPLE = {
  control: 'h-9 w-24',
  surface: 'h-20 w-28',
  inset: 'size-8',
  card: 'h-20 w-32',
  sheet: 'h-24 w-36',
} as const;

const radiusOf = (theme: string) => {
  const found = THEME_DEFINITIONS.find((each) => each.name === theme);
  return parseFloat(found?.values.radius ?? '0.375rem') * 16;
};

const round = (n: number) => Math.round(n * 10) / 10;

export function Roles() {
  const r = radiusOf(useShownTheme());
  return (
    <Panel>
      <ul className="grid gap-3 p-2 sm:grid-cols-2">
        {CORNERS.map((each) => (
          <li key={each.name} className="flex items-center gap-4">
            <div className="grid h-24 w-36 shrink-0 place-items-center">
              <span
                className={`block border border-border bg-muted ${SAMPLE[each.name]} ${ROUNDED[each.name]}`}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h4 className="text-label">
                {each.title}{' '}
                <span className="font-mono text-caption text-muted-foreground tabular-nums">
                  {round(each.px(r))}px
                </span>
              </h4>
              <code className="font-mono text-caption text-muted-foreground">
                {ROUNDED[each.name]}
              </code>
              <p className="text-caption text-muted-foreground">{each.what}</p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const ROWS = [
  { title: 'Light', icon: Sun, swatch: 'bg-[oklch(0.97_0_0)]' },
  { title: 'Midnight', icon: Moon, swatch: 'bg-[oklch(0.25_0.05_265)]' },
  { title: 'Forest', icon: TreePine, swatch: 'bg-[oklch(0.3_0.05_150)]' },
] as const;

function Menu({ concentric }: { readonly concentric: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption text-muted-foreground">
        {concentric ? 'Drawn from the roles' : 'Every corner the same size'}
      </p>
      <ul
        className={`flex w-60 flex-col gap-0.5 border border-border bg-popover p-1 shadow-sheet ${concentric ? 'rounded-surface' : 'rounded-2xl'}`}
      >
        {ROWS.map((row, index) => (
          <li
            key={row.title}
            className={`flex h-12 items-center gap-3 px-2 ${index === 2 ? 'bg-accent' : ''} ${concentric ? 'rounded-control' : 'rounded-2xl'}`}
          >
            <span
              className={`grid h-8 w-11 shrink-0 place-items-center border border-border ${row.swatch} ${concentric ? 'rounded-inset' : 'rounded-2xl'}`}
            >
              <row.icon className="size-3.5 text-white/80" />
            </span>
            <span className="flex-1 text-control">{row.title}</span>
            {index === 2 ? <Check className="size-4" /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Nesting() {
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-center gap-8 p-3">
        <Menu concentric={false} />
        <Menu concentric />
      </div>
    </Panel>
  );
}

export function Scale() {
  return (
    <Panel>
      <div className="overflow-x-auto p-2">
        <table className="w-full text-caption tabular-nums">
          <thead>
            <tr className="text-muted-foreground">
              <th className="py-1 pe-3 text-start font-normal">Theme</th>
              {CORNERS.map((each) => (
                <th key={each.name} className="py-1 pe-3 text-end font-normal">
                  {each.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {THEME_DEFINITIONS.map((theme) => {
              const r = parseFloat(theme.values.radius) * 16;
              return (
                <tr
                  key={theme.name}
                  className="border-t-(length:--hairline) border-border"
                >
                  <td className="py-1.5 pe-3 capitalize">{theme.name}</td>
                  {CORNERS.map((each) => (
                    <td
                      key={each.name}
                      className="py-1.5 pe-3 text-end font-mono"
                    >
                      {round(each.px(r))}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
