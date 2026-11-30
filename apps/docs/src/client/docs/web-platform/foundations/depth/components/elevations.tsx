import { ELEVATIONS, HAIRLINE } from '@kestack/web-platform/ui/foundations';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Each elevation on a card that wears it, with its class and what it is
 * for, then a hairline beside a whole pixel. Switch the theme to see the
 * shadows turn into rings of light.
 */

/** Each utility written out, so Tailwind makes it. */
const SHADOW = {
  sheet: 'shadow-sheet',
  edge: 'shadow-edge',
  drawer: 'shadow-drawer',
} as const;

export function Elevations() {
  return (
    <Panel>
      <ul className="grid gap-4 p-2 sm:grid-cols-3">
        {ELEVATIONS.map((each) => (
          <li
            key={each.name}
            className={`flex flex-col gap-1 rounded-xl bg-background p-4 ${SHADOW[each.name]}`}
          >
            <h4 className="text-label">{each.title}</h4>
            <code className="font-mono text-caption text-muted-foreground">
              shadow-{each.name}
            </code>
            <p className="text-caption text-muted-foreground">{each.what}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function Hairline() {
  return (
    <Panel>
      <div className="flex flex-col gap-4 p-2">
        <div className="flex items-center gap-3">
          <code className="w-28 shrink-0 font-mono text-caption text-muted-foreground">
            --{HAIRLINE.token}
          </code>
          <span className="h-0 flex-1 border-t-(length:--hairline) border-border" />
        </div>
        <div className="flex items-center gap-3">
          <code className="w-28 shrink-0 font-mono text-caption text-muted-foreground">
            1px
          </code>
          <span className="h-0 flex-1 border-t border-border" />
        </div>
      </div>
    </Panel>
  );
}
