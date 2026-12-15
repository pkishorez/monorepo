import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import { ArrowUpRightIcon } from 'lucide-react';
import { EXAMPLES } from '../../../../../content/index.ts';
import { Panel } from '../shared/panel/index.ts';

export function Catalog({
  names,
}: {
  readonly names: readonly (keyof typeof EXAMPLES)[];
}) {
  const [active, preview] = useState<string | null>(null);
  return (
    <Panel>
      <ul className="divide-y divide-border">
        {names.map((name) => {
          const [title, description] = EXAMPLES[name];
          return (
            <li key={name}>
              <div className="flex items-center gap-1">
                <a
                  href={'/web-platform/examples/' + name}
                  target="_blank"
                  rel="noopener"
                  className="flex min-w-0 flex-1 items-center gap-4 rounded-lg p-3 hover:bg-muted focus-visible:outline-ring"
                >
                  <span className="flex-1">
                    <span className="block text-label">
                      {title}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </span>
                    <span className="mt-1 block text-control text-muted-foreground">
                      {description}
                    </span>
                  </span>
                  <ArrowUpRightIcon aria-hidden className="size-5" />
                </a>
                <Button
                  variant="ghost"
                  aria-label={'Preview ' + title}
                  aria-expanded={active === name}
                  onClick={() => preview(active === name ? null : name)}
                >
                  {active === name ? 'Hide' : 'Try here'}
                </Button>
              </div>
              {active === name && (
                <IFrame
                  className="mx-auto my-3 h-[min(70dvh,44rem)] max-w-sm rounded-2xl border border-border"
                  src={'/web-platform/examples/' + name}
                  title={title}
                />
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
