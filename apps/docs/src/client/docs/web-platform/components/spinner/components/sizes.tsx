import {
  SPINNER_SIZES,
  Spinner,
} from '@kestack/web-platform/ui/components/spinner';
import { Panel, Uses } from '../../../shared/panel/index.ts';

/*
 * Each size beside what it is for and where it is used. Beside its own
 * words, the spinner is hidden, and the words are the status.
 */

export function Sizes() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {SPINNER_SIZES.map((size) => (
          <article
            key={size.name}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex h-20 items-center justify-center gap-2 rounded-lg bg-muted/50 text-muted-foreground">
              {size.name === 'default' ? (
                <span role="status" className="flex items-center gap-2">
                  <Spinner aria-hidden="true" />
                  <span className="text-label">Loading messages</span>
                </span>
              ) : (
                <Spinner size={size.name} />
              )}
            </div>
            <div className="space-y-1">
              <h4 className="text-label">
                {size.title}
                <span className="ms-2 font-mono text-caption font-normal text-muted-foreground">
                  {`size="${size.name}"`}
                </span>
              </h4>
              <p className="text-caption text-muted-foreground">{size.what}</p>
            </div>
            <Uses uses={size.uses} />
          </article>
        ))}
      </div>
    </Panel>
  );
}
