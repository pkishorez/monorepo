import { useEffect, useState } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/*
 * The live site can run ahead of the app it is loaded in: a deploy reaches
 * every installed app at once, but native code changes only with a new
 * build from the store. When the site needs native code newer than the
 * app's, it says so here, at the top of every page. In a browser there is
 * no app to be behind, so nothing shows.
 */

/** The oldest app build (iOS `CFBundleVersion`, Android `versionCode`) this site works with. Raise it with every native change the site relies on. */
const NATIVE_BUILD = 2;

const installed = () =>
  App.getInfo().then(
    ({ build }) => Number(build),
    // A build from before @capacitor/app was added has no App plugin.
    () => 0,
  );

export function UpdateApp() {
  const [behind, setBehind] = useState(false);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void installed().then((build) => setBehind(build < NATIVE_BUILD));
  }, []);
  if (!behind) return null;
  return (
    <p
      role="status"
      className="bg-primary px-4 py-2 text-center text-sm text-primary-foreground"
    >
      This version of the app is out of date. Update it from the store to keep
      everything working.
    </p>
  );
}
