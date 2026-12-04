import { FONT_FAMILIES } from '@kestack/web-platform/ui/foundations';
import { Panel } from '../../../shared/panel/index.ts';
import { Uses } from '../../../shared/panel/index.ts';

/*
 * The new UI's two families, each set in itself: what it is for, where it is
 * used, and the stack the browser walks until it finds one.
 */

const SAMPLE = {
  sans: 'Aa Bb Cc 0123',
  mono: 'const id = 42;',
} as const;

const FACE = { sans: 'font-sans', mono: 'font-mono' } as const;

export function Families() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {FONT_FAMILIES.map((family) => (
          <article
            key={family.name}
            className="flex flex-col overflow-hidden rounded-xl border border-border"
          >
            <div
              className={`flex h-32 items-end border-b border-border p-4 ${FACE[family.name]}`}
            >
              <span className="truncate text-title">{SAMPLE[family.name]}</span>
            </div>
            <div className="flex flex-1 flex-col gap-3 p-4">
              <div className="space-y-1">
                <h4 className="text-label">{family.title}</h4>
                <p className="text-caption text-muted-foreground">
                  {family.what}
                </p>
              </div>
              <Uses uses={family.uses} />
              <p className="mt-auto border-t border-border pt-3 font-mono text-[11px] text-muted-foreground">
                <span className="text-foreground">{`font-${family.name}`}</span>
                {'  '}
                {family.stack.join(', ')}
              </p>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
