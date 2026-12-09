import path from 'node:path';
import type { Plugin, Rolldown, ViteDevServer } from 'vite';
import type { PageBuild, PageScript } from '../src/server/page/build.ts';

const ENTRY = 'plugin-page';
const BUILD = 'virtual:plugin-page/build';
const RESOLVED = `\0${BUILD}`;

const built = (): Map<string, PageBuild> => {
  const key = Symbol.for('@kestack/connect-cloud/plugin-page');
  const global = globalThis as { [key]?: Map<string, PageBuild> };
  return (global[key] ??= new Map());
};

const scriptsOf = (html: string): ReadonlyArray<PageScript> => {
  const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? '';
  return Array.from(
    head.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g),
    ([, attributes = '', code = '']) => {
      const src = /\bsrc="([^"]*)"/.exec(attributes)?.[1];
      return src !== undefined ? { src } : { code };
    },
  );
};

type Bundle = Rolldown.OutputBundle;
type Chunk = Rolldown.OutputChunk & {
  readonly viteMetadata?: { readonly importedCss: ReadonlySet<string> };
};

const isChunk = (file: Bundle[string] | undefined): file is Chunk =>
  file?.type === 'chunk';

const entryOf = (bundle: Bundle, base: string): PageBuild => {
  const entry = Object.values(bundle).find(
    (file): file is Chunk =>
      isChunk(file) && file.isEntry && file.name === ENTRY,
  );
  if (entry === undefined)
    throw new Error(`the client build has no ${ENTRY} entry`);
  const styles = new Set<string>();
  const preloads = new Set<string>();
  const seen = new Set<string>();
  const walk = (chunk: Chunk) => {
    if (seen.has(chunk.fileName)) return;
    seen.add(chunk.fileName);
    for (const css of chunk.viteMetadata?.importedCss ?? [])
      styles.add(`${base}${css}`);
    for (const imported of chunk.imports) {
      const next = bundle[imported];
      if (!isChunk(next)) continue;
      preloads.add(`${base}${next.fileName}`);
      walk(next);
    }
  };
  walk(entry);
  return {
    script: `${base}${entry.fileName}`,
    styles: [...styles],
    preloads: [...preloads],
    head: [],
  };
};

export const pageEntry = (file = 'src/page.tsx'): Plugin => {
  let root = process.cwd();
  let base = '/';
  let server: ViteDevServer | undefined;
  return {
    name: '@kestack/connect-cloud/plugin-page',
    config: (config) => ({
      environments: {
        client: {
          build: {
            rolldownOptions: {
              input: { [ENTRY]: path.resolve(config.root ?? root, file) },
            },
          },
        },
      },
    }),
    configResolved(config) {
      root = config.root;
      base = config.base;
    },
    configureServer(dev) {
      server = dev;
    },
    resolveId: (id) => (id === BUILD ? RESOLVED : undefined),
    async load(id) {
      if (id !== RESOLVED) return undefined;
      if (this.environment.config.command === 'serve') {
        const html = server
          ? await server.transformIndexHtml(
              '/',
              '<html><head></head><body></body></html>',
            )
          : '';
        const dev: PageBuild = {
          script: `${base}${file}`,
          styles: [],
          preloads: [],
          head: scriptsOf(html),
        };
        return `export default ${JSON.stringify(dev)};`;
      }
      const page = built().get(root);
      if (page === undefined)
        this.error(
          'the client was not built before the Worker: build with `vite build`',
        );
      return `export default ${JSON.stringify(page)};`;
    },
    generateBundle(_options, bundle) {
      if (this.environment.name !== 'client') return;
      built().set(root, entryOf(bundle, base));
    },
  };
};
