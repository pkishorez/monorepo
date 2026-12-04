import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Screen } from '../logic/shared/index.ts';

export function Waiting({
  screen,
  onReload,
  onTrust,
}: {
  readonly screen: Exclude<
    Screen,
    { readonly _tag: 'Sandboxed' } | { readonly _tag: 'Drawn' }
  >;
  readonly onReload: () => void;
  readonly onTrust: () => void;
}) {
  switch (screen._tag) {
    case 'Loading':
      return (
        <Said>
          <Spinner />
        </Said>
      );
    case 'Starting':
      return (
        <Said>
          <Spinner />
          <span>{screen.line ?? 'Starting on its Computer…'}</span>
        </Said>
      );
    case 'Away':
      return (
        <Said>
          {screen.computer} can’t be reached now. This plugin opens again once
          it’s back.
        </Said>
      );
    case 'Missing':
      return (
        <Said>
          This plugin isn’t here any more. Its Computer may no longer have it.
        </Said>
      );
    case 'NoPage':
      return <Said>This plugin has no page to show.</Said>;
    case 'Untrusted':
      return (
        <Said>
          <span>
            This plugin’s page can only run inside Connect itself, so it opens
            once you trust it.
          </span>
          <Button variant="secondary" onClick={onTrust}>
            Trust this plugin…
          </Button>
        </Said>
      );
    case 'Failed':
      return (
        <Said>
          <span className="text-failed-foreground">{screen.why}</span>
          <Button variant="secondary" onClick={onReload}>
            Try again
          </Button>
        </Said>
      );
  }
}

function Said({ children }: { readonly children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-body text-muted-foreground">
      {children}
    </div>
  );
}
