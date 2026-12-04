import {
  BADGE_VARIANTS,
  Badge,
} from '@kestack/web-platform/ui/components/badge';
import { Panel, Uses } from '../../../shared/panel/index.ts';

/* Each variant beside what it is for and where it is used. */

export function Variants() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {BADGE_VARIANTS.map((variant) => (
          <article
            key={variant.name}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex h-20 items-center justify-center gap-2 rounded-lg bg-muted/50">
              <span className="text-label">Release notes</span>
              <Badge variant={variant.name}>{variant.uses[0]}</Badge>
            </div>
            <div className="space-y-1">
              <h4 className="text-label">
                {variant.title}
                <span className="ms-2 font-mono text-caption font-normal text-muted-foreground">
                  {`variant="${variant.name}"`}
                </span>
              </h4>
              <p className="text-caption text-muted-foreground">
                {variant.what}
              </p>
            </div>
            <Uses uses={variant.uses} />
          </article>
        ))}
      </div>
    </Panel>
  );
}
