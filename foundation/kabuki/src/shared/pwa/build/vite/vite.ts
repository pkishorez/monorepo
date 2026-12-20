import { Schema } from 'effect';
import type { Plugin } from 'vite';
import { PwaOptions, resolvePwaConfig } from '../index.ts';
import {
  buildPlugin,
  makeBuildState,
  type PwaWritten,
  type WorkerScript,
} from './build/index.ts';
import { clientModulePlugin } from './client/index.ts';
import { devPlugin, type WorkerHalves, workerScript } from './worker/index.ts';

/** What a platform built on Kabuki adds to `pwa()`, beside the options an app writes. */
export interface PwaExtras {
  /** The worker halves of the plugins the app at `root` depends on, started after `plugins`; none by default. */
  readonly workerPlugins?: WorkerHalves;
  /** Told the Build ID once the client is built: Start writes it into the Pages manifest. */
  readonly built?: (buildId: string) => void;
  /** Told what the build wrote once the worker is written, and awaited: a platform writes its own files from it. */
  readonly written?: (pwa: PwaWritten) => Promise<void> | void;
}

const none: WorkerHalves = () => [];

/**
 * Turns a Kabuki Start app into a PWA: its manifest, and its worker, written
 * beside the client's files once Start has built both sides.
 *
 * The worker precaches the assets and the App Shell, `/_shell.html`, when the
 * build wrote one, and answers every page with it, so the app opens without
 * the network. Invalid options throw
 * here, at config time.
 */
export const pwa = (options: PwaOptions, extras: PwaExtras = {}): Plugin[] => {
  const config = resolvePwaConfig(
    Schema.decodeUnknownSync(PwaOptions)(options),
  );
  const state = makeBuildState();
  const halves = extras.workerPlugins ?? none;
  const script: WorkerScript = (build) =>
    build === null
      ? workerScript({ killSwitch: true })
      : workerScript({
          ...build,
          killSwitch: false,
          worker: config.worker,
          plugins: config.plugins,
          halves: halves(build.root),
        });
  return [
    clientModulePlugin(config, state),
    buildPlugin(config, state, script, extras.built, extras.written),
    devPlugin(config, halves),
  ];
};
