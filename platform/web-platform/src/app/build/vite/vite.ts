import type { IncomingMessage } from 'node:http';
import { isIP, connect as netConnect } from 'node:net';
import type { Duplex } from 'node:stream';
import { connect as tlsConnect } from 'node:tls';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { start } from '@kestack/kabuki/react/start/vite';
import type { StartOptions } from '@kestack/kabuki/start/types';
import {
  defaultClientConditions,
  defaultServerConditions,
  type Plugin,
} from 'vite';
import { noFake } from '../no-fake/index.ts';
import { writeManifest } from './manifest.ts';
import { pluginHalves } from '../../../native/plugins/node/index.ts';

type PwaOptions = Exclude<StartOptions['pwa'], false | undefined>;

export interface AppOptions extends Omit<
  StartOptions,
  'pwa' | 'workerPlugins' | 'pwaWritten'
> {
  /** The app's name, as the manifest and the Install Prompt give it. */
  readonly name: string;
  /** The rest of the PWA's options, or `false` for no PWA. */
  readonly pwa?: Omit<PwaOptions, 'name'> | false;
  /** React's plugin's options, such as `include` for MDX. */
  readonly react?: Parameters<typeof react>[0];
  /**
   * The DevTools Server a Kabuki Session reaches at `/__devtools/kabuki/connect` under `vite dev`, `http://127.0.0.1:14400` by default; `false` for none.
   *
   * Only a page of this site passes, and DevTools hears it as this server.
   */
  readonly devtools?: string | false;
}

export const server: Plugin = {
  name: '@kestack/web-platform:app',
  config: () => ({
    ssr: { noExternal: ['@kestack/web-platform'] },
    resolve: { alias: { debug: 'debug/src/browser.js' } },
  }),
};

export const source: Plugin = {
  name: '@kestack/web-platform:source',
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

const DEVTOOLS_PATH = '/__devtools';

const CONNECT_PATH = '/kabuki/connect';

const connectOf = (url: string | undefined) => {
  const prefix = `${DEVTOOLS_PATH}${CONNECT_PATH}`;
  if (url === undefined || !url.startsWith(prefix)) return null;
  const rest = url.slice(prefix.length);
  return rest === '' || rest.startsWith('?') ? `${CONNECT_PATH}${rest}` : null;
};

type AllowedHosts = ReadonlyArray<string> | true | undefined;

const isAllowedHost = (hostname: string, allowed: AllowedHosts) =>
  allowed === true ||
  isIP(withoutIpv6Brackets(hostname)) !== 0 ||
  hostname === 'localhost' ||
  hostname.endsWith('.localhost') ||
  (allowed ?? []).some((entry) =>
    entry.startsWith('.')
      ? hostname === entry.slice(1) || hostname.endsWith(entry)
      : hostname === entry,
  );

const isOwnPage = (request: IncomingMessage, allowed: AllowedHosts) => {
  const { origin, host } = request.headers;
  if (origin === undefined || !URL.canParse(origin)) return false;
  const page = new URL(origin);
  return page.host === host && isAllowedHost(page.hostname, allowed);
};

const withoutIpv6Brackets = (hostname: string) =>
  hostname.replace(/^\[(.*)\]$/, '$1');

const pipeUpgrade = (
  target: URL,
  path: string,
  request: IncomingMessage,
  socket: Duplex,
  head: Buffer,
) => {
  const secure = target.protocol === 'https:' || target.protocol === 'wss:';
  const port = Number(target.port) || (secure ? 443 : 80);
  const host = withoutIpv6Brackets(target.hostname);
  const upstream = secure
    ? tlsConnect({
        host,
        port,
        ...(isIP(host) === 0 ? { servername: host } : {}),
      })
    : netConnect({ host, port });
  const lines = [`GET ${target.pathname.replace(/\/$/, '')}${path} HTTP/1.1`];
  for (let i = 0; i < request.rawHeaders.length; i += 2) {
    const key = request.rawHeaders[i]!;
    if (key.toLowerCase() === 'origin') continue;
    lines.push(
      `${key}: ${key.toLowerCase() === 'host' ? target.host : request.rawHeaders[i + 1]}`,
    );
  }
  upstream.once(secure ? 'secureConnect' : 'connect', () => {
    upstream.write(`${lines.join('\r\n')}\r\n\r\n`);
    if (head.length > 0) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  const close = () => {
    upstream.destroy();
    socket.destroy();
  };
  upstream.on('error', close);
  socket.on('error', close);
  upstream.on('close', close);
  socket.on('close', close);
};

export const devtools = (target: string): Plugin => ({
  name: '@kestack/web-platform:devtools',
  apply: (_config, { command, isPreview }) => command === 'serve' && !isPreview,
  configureServer: (viteServer) => {
    const http = viteServer.httpServer;
    if (!http) return;
    const to = new URL(target);
    const emit = http.emit.bind(http) as (
      event: string,
      ...args: Array<unknown>
    ) => boolean;
    http.emit = ((event: string, ...args: Array<unknown>) => {
      const [request, socket, head] = args as [IncomingMessage, Duplex, Buffer];
      const path = event === 'upgrade' ? connectOf(request.url) : null;
      if (path === null) return emit(event, ...args);
      if (isOwnPage(request, viteServer.config.server.allowedHosts))
        pipeUpgrade(to, path, request, socket, head);
      else socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return true;
    }) as typeof http.emit;
  },
});

export const noFakes: Plugin = { ...(noFake() as Plugin), apply: 'build' };

/**
 * Every Vite plugin a kestack app needs: `plugins: [app({ name })]`.
 *
 * Tailwind, React and Start, whose PWA gets the worker halves of the
 * app's Shell Plugins and writes `/__manifest.json` when the app has an
 * `app.config.ts`; `cdn: cloudflare()` draws pages on the CDN.
 */
export const app = ({
  name,
  pwa: pwaOptions = {},
  react: reactOptions,
  devtools: devtoolsTarget = 'http://127.0.0.1:14400',
  ...startOptions
}: AppOptions): Plugin[] => {
  const plugins: Array<unknown> = [];
  plugins.push(tailwindcss(), react(reactOptions));
  plugins.push(
    start({
      ...startOptions,
      pwa: pwaOptions === false ? false : { ...pwaOptions, name },
      workerPlugins: (root) => pluginHalves(root, 'worker'),
      pwaWritten: writeManifest,
    }),
  );
  plugins.push(server, source, noFakes);
  if (devtoolsTarget !== false) plugins.push(devtools(devtoolsTarget));
  return plugins.flat() as Plugin[];
};
