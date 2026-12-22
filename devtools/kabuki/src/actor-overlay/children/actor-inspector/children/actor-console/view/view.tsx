import { CornerDownLeftIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Textarea } from '@kestack/web-platform/ui/components/input';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { isRunning, recalledCode, shownRuns } from '../shared/index.ts';
import type { ConsoleShape, Shown } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof ConsoleShape>;

function Run({ run }: { readonly run: Shown }) {
  return (
    <li className="flex flex-col gap-1 border-b border-border px-4 py-2.5 font-mono text-caption">
      <pre className="whitespace-pre-wrap text-muted-foreground wrap-anywhere">
        <span aria-hidden>› </span>
        {run.code}
      </pre>
      {run.value !== null && (
        <pre className="whitespace-pre-wrap wrap-anywhere">{run.value}</pre>
      )}
      {run.error !== null && (
        <div role="alert" className="flex flex-col gap-1 text-destructive">
          <p className="wrap-anywhere">{run.error}</p>
          {run.stack !== null && (
            <details>
              <summary className="cursor-default text-destructive/80">
                Stack
              </summary>
              <pre className="whitespace-pre-wrap wrap-anywhere text-destructive/80">
                {run.stack}
              </pre>
            </details>
          )}
        </div>
      )}
    </li>
  );
}

export function Body(self: BodyProps) {
  const { state, send } = self;
  const runs = shownRuns(self);
  const running = isRunning(self);
  const recalled = recalledCode(self);
  const [draft, setDraft] = useState('');
  const [back, setBack] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const at = list.current;
    if (at) at.scrollTop = at.scrollHeight;
  }, [runs.length, running]);
  const run = () => {
    const code = draft.trim();
    if (code === '' || running) return;
    send({ _tag: 'Ran', code });
    setDraft('');
    setBack(-1);
  };
  const recall = (to: number) => {
    if (to < -1 || to >= recalled.length) return;
    setBack(to);
    setDraft(to === -1 ? '' : (recalled[to] ?? ''));
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={list}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {runs.length === 0 && !running ? (
          <p className="px-6 py-10 text-center text-caption text-balance text-muted-foreground">
            Run JavaScript in the app’s page. What it returns, or throws, shows
            here.
          </p>
        ) : (
          <ul aria-label="Runs">
            {runs.map((one) => (
              <Run key={one.id} run={one} />
            ))}
            {state._tag === 'Running' && (
              <li className="flex items-center gap-2 px-4 py-2.5 font-mono text-caption text-muted-foreground">
                <pre className="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere">
                  <span aria-hidden>› </span>
                  {state.code}
                </pre>
                <Spinner label="Running" />
              </li>
            )}
          </ul>
        )}
      </div>
      <form
        className="flex shrink-0 items-end gap-2 border-t border-border p-2 pb-[max(0.5rem,var(--safe-bottom,env(safe-area-inset-bottom)))]"
        onSubmit={(event) => {
          event.preventDefault();
          run();
        }}
      >
        <Textarea
          aria-label="Code"
          value={draft}
          rows={1}
          placeholder="document.title"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="max-h-40 min-h-11 font-mono [field-sizing:content]"
          onChange={(event) => {
            setDraft(event.target.value);
            setBack(-1);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              run();
            } else if (event.key === 'ArrowUp' && !draft.includes('\n')) {
              event.preventDefault();
              recall(back + 1);
            } else if (event.key === 'ArrowDown' && !draft.includes('\n')) {
              event.preventDefault();
              recall(back - 1);
            }
          }}
        />
        <Button type="submit" size="icon" aria-label="Run" disabled={running}>
          <CornerDownLeftIcon aria-hidden />
        </Button>
      </form>
    </div>
  );
}
