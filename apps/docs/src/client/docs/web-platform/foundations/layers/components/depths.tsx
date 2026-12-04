import { LAYERS } from '@kestack/web-platform/ui/foundations';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * The depths of a screen, drawn as a stack seen from the top: the
 * browser's top layer first, then each layer down to the page. Each says
 * its class, its z-index and what goes there.
 */

const TOP = {
  title: 'Top layer',
  className: 'none',
  z: 'above all',
  what: 'Where UI SDK opens popups, menus, dialogs and toasts. The browser keeps it above every z-index, so it needs no number.',
};

const ROWS = [
  TOP,
  ...[...LAYERS].reverse().map((layer) => ({
    title: layer.title,
    className: layer.z === 0 ? 'none' : `z-${layer.name}`,
    z: String(layer.z),
    what: layer.what,
  })),
];

export function Depths() {
  return (
    <Panel>
      <ol className="flex flex-col gap-2">
        {ROWS.map((row, index) => (
          <li
            key={row.title}
            style={{ marginInlineStart: `${index * 12}px` }}
            className="flex flex-col gap-1 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:flex-row sm:items-baseline sm:gap-4"
          >
            <div className="flex shrink-0 items-baseline gap-2 sm:w-44">
              <h4 className="text-label">{row.title}</h4>
              <code className="font-mono text-caption text-muted-foreground">
                {row.className === 'none'
                  ? row.z
                  : `${row.className} · ${row.z}`}
              </code>
            </div>
            <p className="text-caption text-muted-foreground">{row.what}</p>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
