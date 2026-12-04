import {
  THEME_ATTRIBUTE,
  THEME_DEFINITIONS,
} from '@kestack/web-platform/ui/foundations';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Every theme, drawn in itself: its name, whether it is light or dark,
 * what it is, and a strip of its surfaces. Each card is marked with its
 * own theme, so all five show at once, whatever the switch says.
 */

const SURFACES = ['bg-background', 'bg-card', 'bg-muted', 'bg-primary'];

export function Themes() {
  return (
    <Panel>
      <ul className="grid gap-3 sm:grid-cols-2">
        {THEME_DEFINITIONS.map((theme) => (
          <li
            key={theme.name}
            {...{ [THEME_ATTRIBUTE]: theme.name }}
            className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4 text-foreground"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="text-label capitalize">{theme.name}</h4>
              <code className="font-mono text-caption text-muted-foreground">
                {theme.scheme}
              </code>
            </div>
            <p className="text-caption text-muted-foreground">{theme.about}</p>
            <div aria-hidden className="flex gap-1.5">
              {SURFACES.map((surface) => (
                <span
                  key={surface}
                  className={`h-6 flex-1 rounded-md border border-border ${surface}`}
                />
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
