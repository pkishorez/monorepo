import { CONTROL_TEXT, SIZES } from '@kestack/web-platform/ui/foundations';
import type { SizeName } from '@kestack/web-platform/ui/foundations';
import { Panel, Uses } from '../../../shared/panel/index.ts';

/*
 * Every size, drawn at the height the pointer reading the page gets: the
 * bar is as tall as `h-<size>` is here and now, so a phone shows the
 * touch heights and a mouse the dense ones. Beside it, both numbers.
 * Tailwind finds class names by reading the source, so each is written
 * out in full.
 */

const BAR = {
  control: 'h-control',
  'control-sm': 'h-control-sm',
  'control-xs': 'h-control-xs',
  item: 'h-item',
  row: 'h-row',
  'row-2': 'h-row-2',
} as const satisfies Record<SizeName, string>;

export function Sizes() {
  return (
    <Panel>
      <ol className="divide-y divide-border rounded-xl border border-border">
        {SIZES.map((size) => (
          <li
            key={size.name}
            className="grid gap-4 p-4 sm:grid-cols-[8rem_minmax(0,1fr)_14rem] sm:items-center"
          >
            <div className="flex items-center">
              <span
                aria-hidden
                className={`w-full rounded-md bg-muted-foreground/30 ${BAR[size.name]}`}
              />
            </div>
            <div className="min-w-0 space-y-1">
              <h4 className="text-label">{size.title}</h4>
              <p className="text-caption text-muted-foreground">{size.what}</p>
              <Uses uses={size.uses} />
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-caption tabular-nums">
              <dt className="text-muted-foreground">class</dt>
              <dd className="font-mono">{`h-${size.name}`}</dd>
              <dt className="text-muted-foreground">touch</dt>
              <dd>{`${size.touch}px`}</dd>
              <dt className="text-muted-foreground">mouse</dt>
              <dd>{`${size.mouse}px`}</dd>
            </dl>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/** The control text, set in itself, with both settings beside it. */
export function ControlText() {
  return (
    <Panel>
      <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center">
        <p className="text-control">{CONTROL_TEXT.sample}</p>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-caption tabular-nums">
          <dt className="text-muted-foreground">class</dt>
          <dd className="font-mono">text-control</dd>
          <dt className="text-muted-foreground">touch</dt>
          <dd>{`${CONTROL_TEXT.touch.size}px on ${CONTROL_TEXT.touch.leading}px lines`}</dd>
          <dt className="text-muted-foreground">mouse</dt>
          <dd>{`${CONTROL_TEXT.mouse.size}px on ${CONTROL_TEXT.mouse.leading}px lines`}</dd>
        </dl>
      </div>
    </Panel>
  );
}
