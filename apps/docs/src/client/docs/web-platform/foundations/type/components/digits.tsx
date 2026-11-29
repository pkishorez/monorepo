import { Panel } from '../../../shared/panel/index.ts';

/*
 * Why numbers that change use fixed-width digits: the same times set
 * both ways, each with a line at its end. In Inter a 1 is narrower than
 * a 4, so without `tabular-nums` the lines don't meet, and a ticking
 * clock shifts what sits beside it.
 */

const TIMES = ['11:11', '44:44', '10:48'] as const;

export function Digits() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ['Without tabular-nums', ''],
            ['With tabular-nums', 'tabular-nums'],
          ] as const
        ).map(([title, digits]) => (
          <div key={title} className="rounded-xl border border-border p-4">
            <p className="text-caption text-muted-foreground">{title}</p>
            <ul className={`mt-2 text-title ${digits}`}>
              {TIMES.map((time) => (
                <li key={time}>
                  <span className="border-e-2 border-primary pe-1">{time}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Panel>
  );
}
