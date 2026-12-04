import { TEXT_ROLES } from '@kestack/web-platform/ui/foundations';
import type { TextRoleName } from '@kestack/web-platform/ui/foundations';
import { Panel } from '../../../shared/panel/index.ts';
import { Uses } from '../../../shared/panel/index.ts';

/*
 * Every text role, smallest first: a sample set in it, then what it is,
 * where it is used, and the size, line height, weight and letter spacing
 * it fixes. Tailwind finds class names by reading the source, so each
 * role's class is written out here in full.
 */

const CLASS = {
  caption: 'text-caption',
  label: 'text-label',
  bar: 'text-bar',
  body: 'text-body',
  lede: 'text-lede',
  screen: 'text-screen',
  title: 'text-title',
  display: 'text-display',
} as const satisfies Record<TextRoleName, string>;

export function TypeScale() {
  return (
    <Panel>
      <ol className="divide-y divide-border rounded-xl border border-border">
        {TEXT_ROLES.map((role) => (
          <li
            key={role.name}
            className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_15rem] sm:items-center"
          >
            <p className={`min-w-0 text-pretty ${CLASS[role.name]}`}>
              {role.sample}
            </p>
            <div className="space-y-2">
              <div className="space-y-0.5">
                <h4 className="text-label">{role.title}</h4>
                <p className="text-caption text-muted-foreground">
                  {role.what}
                </p>
              </div>
              <Uses uses={role.uses} />
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 border-t border-border pt-2 font-mono text-[11px] tabular-nums">
                <dt className="text-muted-foreground">class</dt>
                <dd className="text-foreground">{CLASS[role.name]}</dd>
                <dt className="text-muted-foreground">size</dt>
                <dd>{`${role.size}px on ${role.leading}px lines`}</dd>
                <dt className="text-muted-foreground">weight</dt>
                <dd>{role.weight}</dd>
                <dt className="text-muted-foreground">spacing</dt>
                <dd>{role.tracking === 0 ? 'none' : `${role.tracking}em`}</dd>
              </dl>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
