import { fileURLToPath } from 'node:url';
import { start } from '@kestack/kabuki/react/start/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {
  defaultClientConditions,
  defaultServerConditions,
  type Connect,
  type Plugin,
  type PluginOption,
  type ViteDevServer,
} from 'vite';

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

const source: Plugin = {
  name: '@kestack/auth-toolkit:source',
  enforce: 'post',
  configEnvironment: (name, options, { command }) => {
    if (command !== 'serve') return;
    const defaults =
      name === 'client' ? defaultClientConditions : defaultServerConditions;
    return {
      resolve: {
        conditions:
          options.resolve?.conditions === undefined
            ? ['@kestack/source', ...defaults]
            : ['@kestack/source'],
      },
    };
  },
};

/** The paths `vite dev` leaves to the Auth Worker: Better Auth, the Pages API and discovery. */
export const WORKER_PATHS = ['/api/auth', '/pages/api', '/.well-known'];

/** The paths the Service Worker never answers or keeps: every one the Auth Worker answers itself. */
export const NEVER_CACHED = [
  '/api/',
  '/pages/api/',
  '/.well-known/',
  '/oauth2/',
];

const PAGE_COLOR = '#f8f9fb';

const pwa = {
  name: 'Account',
  neverCache: NEVER_CACHED,
  update: { checkIntervalMinutes: 15 },
  manifest: {
    short_name: 'Account',
    theme_color: PAGE_COLOR,
    background_color: PAGE_COLOR,
  },
};

const publicFiles: Plugin = {
  name: '@kestack/auth-toolkit:public',
  config: () => ({ publicDir: here('./public') }),
};

const isWorkerPath = (url = '/') => {
  const pathname = url.split(/[?#]/)[0]!;
  return WORKER_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
};

const passingWorkerPaths = (server: ViteDevServer): ViteDevServer => {
  const middlewares = server.middlewares;
  const passing = {
    use: (handle: Connect.NextHandleFunction) =>
      middlewares.use((request, response, next) =>
        isWorkerPath(request.url) ? next() : handle(request, response, next),
      ),
  };
  return new Proxy(server, {
    get: (target, key, receiver) =>
      key === 'middlewares' ? passing : Reflect.get(target, key, receiver),
  });
};

type ServerHook = (this: unknown, server: ViteDevServer) => unknown;

const workerFirst = <P extends { readonly configureServer?: unknown }>(
  plugin: P,
): P => {
  const hook = plugin.configureServer;
  return typeof hook === 'function'
    ? {
        ...plugin,
        configureServer(this: unknown, server: ViteDevServer) {
          return (hook as ServerHook).call(this, passingWorkerPaths(server));
        },
      }
    : plugin;
};

/**
 * The pages' plugins: Tailwind, React and Kabuki Start, building the App
 * Shell the Auth Worker serves for every page, and the PWA around it.
 *
 * In `vite dev`, Start draws the Shell for a page and leaves the Worker's own
 * paths, `/api/auth`, `/pages/api` and `/.well-known`, to the Worker.
 */
export const pages = (): PluginOption[] => [
  tailwindcss(),
  react(),
  ...(start({ app: here('./app'), pwa }).map(
    workerFirst,
  ) as unknown as Plugin[]),
  publicFiles,
  source,
];
