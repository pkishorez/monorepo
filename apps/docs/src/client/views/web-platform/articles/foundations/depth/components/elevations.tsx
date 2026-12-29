import { ELEVATIONS, HAIRLINE } from '@kestack/web-platform/ui/foundations';
import { Panel } from '../../../shared/panel/index.ts';

const SHADOW = {
  popup: 'shadow-popup',
  sheet: 'shadow-sheet',
  edge: 'shadow-edge',
  drawer: 'shadow-drawer',
} as const;

export function Elevations() {
  return (
    <Panel>
      <ul className="grid gap-4 p-2 sm:grid-cols-2">
        {ELEVATIONS.map((each) => (
          <li
            key={each.name}
            className={`flex flex-col gap-1 rounded-xl bg-popover p-4 ${SHADOW[each.name]}`}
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
