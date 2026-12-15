import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  fnv1a64,
  MANIFEST_URL,
  PAGES_MANIFEST_PATH,
} from '../../pwa/build/index.ts';
import type { PageEntry, PagesManifest } from '../../pwa/build/index.ts';
import type { ClientAssets } from '../app/index.ts';
import type { Listed, Renderer } from '../render/index.ts';

export interface Site {
  readonly outDir: string;
  readonly publicDir: string | false;
  readonly renderer: Renderer;
  readonly assets: ClientAssets;
  readonly build: string;
  readonly cdn: boolean;
  readonly site: string | undefined;
  readonly warn: (message: string) => void;
}

const AT_ONCE = 8;

const NOT_FOUND_AT = '/_kabuki/404';

const fileOf = (routesBase: string, url: string) => {
  const rest = url.slice(routesBase.length).replace(/^\//, '');
  return rest === '' ? 'index.html' : rest;
};

const htmlOf = (routesBase: string, page: string) => {
  const rest = fileOf(routesBase, page);
  return rest === 'index.html' ? rest : `${rest.replace(/\/$/, '')}.html`;
};

const isIndexable = (robots: string | undefined) =>
  !(robots ?? '').toLowerCase().includes('noindex');

const escape = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const sitemapOf = (site: string, pages: ReadonlyArray<PageEntry>) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages
      .filter((page) => page.indexable)
      .map(
        (page) =>
          `  <url><loc>${escape(new URL(page.path, site).href)}</loc></url>`,
      ),
    '</urlset>',
    '',
  ].join('\n');

const BEGIN = '# kabuki start: begin';
const END = '# kabuki start: end';

const withOwn = (existing: string | null, lines: ReadonlyArray<string>) => {
  const text = existing ?? '';
  const begin = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  const own =
    begin < 0 || end < begin
      ? text
      : text.slice(0, begin) + text.slice(end + END.length).replace(/^\n/, '');
  const head = own.length === 0 || own.endsWith('\n') ? own : `${own}\n`;
  return `${head}${BEGIN}\n${lines.join('\n')}\n${END}\n`;
};

const headersOf = (base: string) => {
  const at = (file: string) => `${base}${file.replace(/^\//, '')}`;
  const rule = (paths: ReadonlyArray<string>, value: string) =>
    paths.map((file) => `${at(file)}\n  Cache-Control: ${value}`);
  return [
    ...rule(['/assets/*'], 'public, max-age=31536000, immutable'),
    ...rule(
      ['/sw.js', MANIFEST_URL, '/_shell.html', '/index.html', '/_kabuki/*'],
      'no-cache',
    ),
    ...rule(['/_data/*', '/*.html'], 'public, max-age=0, must-revalidate'),
  ];
};

const HOLE = '__kabuki_param__';

const redirectsOf = (routes: Renderer['routes']): Array<string> =>
  Object.entries(routes.redirect).flatMap(([from, to]) => {
    const names = from
      .split('/')
      .filter((part) => part.startsWith(':') || part.startsWith('*'));
    const holes = Object.fromEntries(
      names.map((name, at) => [name.slice(1), `${HOLE}${at}`]),
    );
    let target: string;
    try {
      target = routes.path(to(routes, holes) as never);
    } catch {
      return [];
    }
    names.forEach((name, at) => {
      target = target
        .split(`${HOLE}${at}`)
        .join(name.startsWith('*') ? ':splat' : name);
    });
    if (target.includes(HOLE)) return [];
    const source = from
      .split('/')
      .map((part) => (part.startsWith('*') ? '*' : part))
      .join('/');
    return [`${routes.base}${source} ${target} 308`];
  });

const inBatches = async <A, B>(
  items: ReadonlyArray<A>,
  each: (item: A) => Promise<B>,
): Promise<Array<B>> => {
  const out: Array<B> = [];
  for (let at = 0; at < items.length; at += AT_ONCE)
    out.push(...(await Promise.all(items.slice(at, at + AT_ONCE).map(each))));
  return out;
};

export const writeSite = async (site: Site): Promise<PagesManifest> => {
  const { outDir, renderer, assets } = site;
  const routesBase = renderer.routes.base;
  const write = async (file: string, body: string) => {
    const at = path.join(outDir, file);
    await mkdir(path.dirname(at), { recursive: true });
    await writeFile(at, body);
  };
  const listed = await renderer.pages();
  const home = listed.some((page) => page.path === assets.base);
  const shell = await renderer.shell();
  await write('_shell.html', shell);
  if (!home || site.cdn) await write('index.html', shell);
  else {
    const lost = await renderer.render(`${routesBase}${NOT_FOUND_AT}`);
    if (lost._tag === 'Page') await write('404.html', lost.html);
  }

  const written = new Set<string>();
  const drawPage = async (page: Listed): Promise<PageEntry> => {
    const entry = {
      path: page.path,
      route: page.route,
      data: page.data,
      ...(page.metadata.title !== undefined && { title: page.metadata.title }),
      indexable: isIndexable(page.metadata.robots),
    };
    if (site.cdn) return { ...entry, html: page.path, hash: '' };
    const drawn = await renderer.render(page.path);
    if (drawn._tag !== 'Page' || drawn.status !== 200)
      throw new Error(
        `[@kestack/kabuki/start] ${page.route} at ${page.path} is listed to draw, and it ${drawn._tag === 'Redirect' ? `redirects to ${drawn.location}` : 'has no Static Data there (NotFound)'}`,
      );
    const html = htmlOf(routesBase, page.path);
    await write(html, drawn.html);
    for (const [file, value] of Object.entries(drawn.data)) {
      if (written.has(file)) continue;
      written.add(file);
      await write(fileOf(routesBase, file), JSON.stringify(value));
    }
    return {
      ...entry,
      ...(drawn.metadata.title !== undefined && {
        title: drawn.metadata.title,
      }),
      indexable: isIndexable(drawn.metadata.robots),
      html: `${routesBase}/${html}`,
      hash: fnv1a64(
        `${drawn.html}\u0000${page.data.map((file) => JSON.stringify(drawn.data[file])).join('\u0000')}`,
      ),
    };
  };
  const pages = await inBatches(listed, drawPage);

  const manifest: PagesManifest = {
    version: 1,
    build: site.build,
    builtAt: new Date().toISOString(),
    base: assets.base,
    shell: `${assets.base}_shell.html`,
    cdn: site.cdn,
    pages,
  };
  await write(PAGES_MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  await write('_kabuki/start.json', JSON.stringify(assets));

  if (site.site) await write('sitemap.xml', sitemapOf(site.site, pages));
  else if (pages.length > 0)
    site.warn('no sitemap.xml: give start({ site: "https://…" }) to write one');
  const ownRobots =
    site.publicDir !== false &&
    existsSync(path.join(site.publicDir, 'robots.txt'));
  if (!ownRobots)
    await write(
      'robots.txt',
      [
        'User-agent: *',
        'Allow: /',
        ...(site.site
          ? [`Sitemap: ${new URL(`${assets.base}sitemap.xml`, site.site).href}`]
          : []),
        '',
      ].join('\n'),
    );
  const own = async (file: string, lines: ReadonlyArray<string>) => {
    const at = path.join(outDir, file);
    await write(
      file,
      withOwn(existsSync(at) ? await readFile(at, 'utf8') : null, lines),
    );
  };
  await own('_headers', headersOf(assets.base));
  const redirects = redirectsOf(renderer.routes);
  if (redirects.length > 0) await own('_redirects', redirects);
  return manifest;
};
