import { Effect } from 'effect';
import { useEffect, useState } from 'react';
import { platform } from '../plugins/index.ts';
import { shellBehind } from './installed.ts';

/** What a native app says of its build: the oldest one the web code works with, and where to get a newer one. */
export interface NativeBuild {
  readonly minBuild: number;
  readonly updateUrl?: string;
}

/** The app as the update banner reads it: its name, and each native app's build. */
export interface ShellUpdateApp {
  readonly name: string;
  readonly mobile?: NativeBuild;
  readonly desktop?: NativeBuild;
}

const buildHere = (app: ShellUpdateApp): NativeBuild | undefined => {
  const { _tag } = platform();
  if (_tag === 'DesktopApp') return app.desktop;
  if (_tag === 'IosApp' || _tag === 'AndroidApp') return app.mobile;
  return undefined;
};

/** A line asking to update the app, shown only in a native app older than its `minBuild`. */
export function ShellUpdate({ app }: { readonly app: ShellUpdateApp }) {
  const [behind, setBehind] = useState(false);
  const native = buildHere(app);
  const minBuild = native?.minBuild;
  useEffect(() => {
    if (minBuild === undefined) return;
    let live = true;
    void Effect.runPromise(shellBehind(minBuild)).then((value) => {
      if (live) setBehind(value);
    });
    return () => {
      live = false;
    };
  }, [minBuild]);
  if (!behind || native === undefined) return null;
  const updateUrl = native.updateUrl;
  return (
    <p
      role="status"
      className="bg-primary px-4 py-2 text-center text-sm text-primary-foreground"
    >
      This version of {app.name} is out of date.{' '}
      {updateUrl === undefined ? (
        'Update it to keep everything working.'
      ) : (
        <>
          <a
            href={updateUrl}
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
