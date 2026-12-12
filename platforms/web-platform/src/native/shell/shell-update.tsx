import { Effect } from 'effect';
import { useEffect, useState } from 'react';
import type { ShellConfig } from './config.ts';
import { shellBehind } from './installed.ts';

/** A line asking to update the app, shown only in a shell older than `shell.minBuild`. */
export function ShellUpdate({ shell }: { readonly shell: ShellConfig }) {
  const [behind, setBehind] = useState(false);
  useEffect(() => {
    let live = true;
    void Effect.runPromise(shellBehind(shell.minBuild)).then((value) => {
      if (live) setBehind(value);
    });
    return () => {
      live = false;
    };
  }, [shell.minBuild]);
  if (!behind) return null;
  return (
    <p
      role="status"
      className="bg-primary px-4 py-2 text-center text-sm text-primary-foreground"
    >
      This version of {shell.name} is out of date.{' '}
      {shell.updateUrl === undefined ? (
        'Update it to keep everything working.'
      ) : (
        <>
          <a
            href={shell.updateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4"
          >
            Update it
          </a>{' '}
          to keep everything working.
        </>
      )}
    </p>
  );
}
