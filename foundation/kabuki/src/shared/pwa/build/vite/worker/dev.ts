import type { Plugin } from 'vite';
import {
  appBase,
  atBase,
  BuildId,
  MANIFEST_URL,
  type ResolvedPwaConfig,
  withManifestDefaults,
  workerConfigOf,
} from '../../index.ts';
import { type WorkerHalves, workerScript } from './bundle.ts';

export const devPlugin = (
  config: ResolvedPwaConfig,
  halves: WorkerHalves,
): Plugin => ({
  name: '@kestack/kabuki:pwa-dev',
  apply: 'serve',
  configureServer(server) {
    let script: Promise<string> | null = null;
    const build = () =>
      workerScript(
        config.enabled
          ? {
              killSwitch: false,
              info: {
                buildId: BuildId.make('dev'),
                builtAt: new Date().toISOString(),
                precache: [],
                config: workerConfigOf(config),
              },
              root: server.config.root,
              worker: config.worker,
              plugins: config.plugins,
              halves: halves(server.config.root),
              mode: server.config.mode,
              alias: server.config.resolve.alias,
              conditions:
                server.environments['client']?.config.resolve.conditions ??
                server.config.resolve.conditions,
              minify: false,
            }
          : { killSwitch: true },
      );
    server.watcher.on('all', () => {
      script = null;
    });
    const base = server.config.base;
    const manifest = JSON.stringify(
      withManifestDefaults(config.manifest, appBase(base)),
      null,
      2,
    );
    const manifestUrl = atBase(base, MANIFEST_URL);
    const swUrl = atBase(base, config.swUrl);

    server.middlewares.use((req, res, next) => {
      const path = (req.url ?? '').split('?')[0];
      if (path === manifestUrl) {
        res.setHeader('Content-Type', 'application/manifest+json');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(manifest);
        return;
      }
      if (!config.dev || path !== swUrl) {
        next();
        return;
      }
      script ??= build();
      script.then(
        (code) => {
          res.setHeader('Content-Type', 'text/javascript');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(code);
        },
        (error: unknown) => {
          script = null;
          next(error);
        },
      );
    });
  },
});
