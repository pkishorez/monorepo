import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import {
  type Browser,
  chromium,
  type Frame,
  type Page,
  webkit,
} from 'playwright-core';
import { build } from 'vite';
import { themeScript } from '@kestack/web-platform/theme/script';
import type { Open } from './hub.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const CONNECT = join(HERE, '..', '..', '..');
const CLI = join(CONNECT, 'cli', 'bin', 'ke-connect.mjs');

const { values } = parseArgs({
  options: {
    browser: { type: 'string', multiple: true },
    plugin: { type: 'string', multiple: true },
    loader: { type: 'string', multiple: true },
    package: { type: 'string', multiple: true },
    out: { type: 'string' },
    'no-build': { type: 'boolean' },
  },
});

const BROWSERS = values.browser ?? ['chrome', 'webkit'];
const PLUGINS = values.plugin ?? ['todos', 'local-ai-explainer'];
const OUT = values.out ?? join(tmpdir(), 'connect-frame-look');
mkdirSync(OUT, { recursive: true });

const loadersIn = (_browser: string): ReadonlyArray<Open['loader']> =>
  (values.loader as Array<Open['loader']> | undefined) ?? ['web', 'native'];

const say = (line: string) => console.log(`frame:look: ${line}`);
const failures: Array<string> = [];
const fail = (line: string) => {
  failures.push(line);
  console.error(`frame:look: FAILED ${line}`);
};

const GIVEN = new Map(
  (values.package ?? []).map((pair) => {
    const at = pair.indexOf('=');
    return [pair.slice(0, at), pair.slice(at + 1)] as const;
  }),
);

const packageOf = (plugin: string) =>
  GIVEN.get(plugin) ?? join(CONNECT, 'plugins', plugin, 'dist', 'package');

for (const plugin of PLUGINS) {
  if (GIVEN.has(plugin)) continue;
  if (values['no-build'] === true && existsSync(packageOf(plugin))) continue;
  say(`building ${plugin}`);
  execFileSync('node', [CLI, 'build', join(CONNECT, 'plugins', plugin)], {
    stdio: 'inherit',
  });
}

const hubOut = join(OUT, '.hub');
await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  resolve: { conditions: ['@kestack/source', 'browser', 'module'] },
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: hubOut,
    emptyOutDir: true,
    lib: {
      entry: join(HERE, 'hub.ts'),
      formats: ['es'],
      fileName: () => 'hub.mjs',
    },
  },
});

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

const filesOf = (root: string, inside = ''): Array<string> =>
  readdirSync(join(root, inside), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? filesOf(root, join(inside, entry.name))
      : [join(inside, entry.name)],
  );

const bundleOf = (plugin: string) => {
  const root = packageOf(plugin);
  const files = filesOf(root).map((path) => {
    const bytes = readFileSync(join(root, path));
    return {
      path,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      size: bytes.byteLength,
    };
  });
  return { name: plugin, version: 'look', entry: 'index.html', files };
};

const HUB_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>${themeScript({ defaultTheme: 'light' })}</script>
<style>html,body{margin:0;height:100%}#frame iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style>
<script type="module" src="/hub.mjs"></script>
</head>
<body><div id="frame"></div></body>
</html>`;

type Answer = { readonly type: string; readonly body: Buffer | string } | null;

const listen = (answer: (path: string) => Answer) =>
  new Promise<{ server: Server; origin: (host: string) => string }>(
    (resolve) => {
      const server = createServer((request, response) => {
        const path = decodeURIComponent(
          new URL(request.url ?? '/', 'http://here').pathname,
        );
        const found = answer(path);
        response.setHeader('access-control-allow-origin', '*');
        if (found === null) return void response.writeHead(404).end();
        response.writeHead(200, { 'content-type': found.type }).end(found.body);
      });
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address() as { port: number };
        resolve({ server, origin: (host) => `http://${host}:${port}` });
      });
    },
  );

const hub = await listen((path) => {
  if (path === '/') return { type: 'text/html', body: HUB_PAGE };
  if (path === '/hub.mjs')
    return {
      type: 'text/javascript',
      body: readFileSync(join(hubOut, 'hub.mjs')),
    };
  return null;
});

const plugins = await listen((path) => {
  const [, plugin, ...rest] = path.split('/');
  if (plugin === undefined || !PLUGINS.includes(plugin)) return null;
  const file = rest.join('/');
  if (file === 'bundle.json')
    return {
      type: 'application/json',
      body: JSON.stringify(bundleOf(plugin)),
    };
  const at = join(packageOf(plugin), file);
  return file !== '' && existsSync(at)
    ? {
        type: TYPES[extname(at)] ?? 'application/octet-stream',
        body: readFileSync(at),
      }
    : null;
});

const HUB = hub.origin('127.0.0.1');
const SERVED = plugins.origin('localhost');

type Rgba = ReadonlyArray<number>;

interface Seen {
  readonly theme: string | null;
  readonly framed: boolean;
  readonly background: Rgba;
  readonly token: Rgba;
  readonly text: Rgba;
  readonly font: string;
  readonly panel: Rgba | null;
  readonly covered: boolean;
  readonly hiddenShown: number;
  readonly uiSdk: boolean;
}

const seenIn = (frame: Frame): Promise<Seen> =>
  frame.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const paint = canvas.getContext('2d', { willReadFrequently: true })!;
    const rgba = (color: string) => {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = color;
      paint.fillRect(0, 0, 1, 1);
      return Array.from(paint.getImageData(0, 0, 1, 1).data);
    };
    const root = document.documentElement;
    const probe = document.createElement('div');
    probe.style.background = 'var(--background)';
    document.body.append(probe);
    const token = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const body = getComputedStyle(document.body);
    const open = document.querySelector('[data-slot="launcher"][data-open]');
    const surface = open?.querySelector('[data-slot="launcher-panel"] > div');
    const top = document.elementFromPoint(40, 30);
    return {
      theme: root.getAttribute('data-ui-theme'),
      framed: root.hasAttribute('data-framed'),
      background: rgba(body.backgroundColor),
      token: rgba(token),
      text: rgba(body.color),
      font: body.fontFamily,
      panel:
        surface === null || surface === undefined
          ? null
          : rgba(getComputedStyle(surface).backgroundColor),
      covered: open !== null && top !== null && open.contains(top),
      hiddenShown: Array.from(
        document.querySelectorAll('[data-slot][hidden]'),
        (each) => getComputedStyle(each).display,
      ).filter((display) => display !== 'none').length,
      uiSdk:
        document.querySelector('style[id^="ui-sdk-"]') !== null ||
        document.adoptedStyleSheets.length > 0,
    };
  });

const luminance = ([r, g, b]: Rgba) => {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
};

const contrast = (one: Rgba, other: Rgba) => {
  const [light, dark] = [luminance(one), luminance(other)].sort(
    (a, b) => b - a,
  );
  return (light! + 0.05) / (dark! + 0.05);
};

const near = (one: Rgba, other: Rgba) =>
  one.every((value, at) => Math.abs(value - other[at]!) <= 2);

const check = (at: string, seen: Seen, theme: string, scheme: string) => {
  if (seen.theme !== theme) fail(`${at}: the page shows theme ${seen.theme}`);
  if (!seen.framed) fail(`${at}: the page is not marked data-framed`);
  if (seen.background[3] !== 255)
    fail(`${at}: the page's background is not opaque (${seen.background})`);
  if (!near(seen.background, seen.token))
    fail(
      `${at}: the page's background ${seen.background} is not the theme's ${seen.token}`,
    );
  const lit = luminance(seen.background);
  if (scheme === 'light' ? lit < 0.7 : lit > 0.1)
    fail(
      `${at}: a ${scheme} page's background has luminance ${lit.toFixed(2)}`,
    );
  const ratio = contrast(seen.background, seen.text);
  if (ratio < 7)
    fail(`${at}: its text's contrast is only ${ratio.toFixed(1)}:1`);
  if (!seen.font.includes('Inter'))
    fail(`${at}: its text is set in ${seen.font}`);
  if (seen.hiddenShown > 0)
    fail(`${at}: ${seen.hiddenShown} parts marked hidden still show`);
  if (!seen.uiSdk) fail(`${at}: ui-sdk wrote none of its styles`);
};

const checkChat = (at: string, seen: Seen) => {
  if (seen.panel === null) return fail(`${at}: the chat never opened`);
  if (seen.panel[3] !== 255 || !near(seen.panel, seen.token))
    fail(
      `${at}: the chat's surface ${seen.panel} is not the theme's ${seen.token}`,
    );
  if (!seen.covered)
    fail(`${at}: the page's title still shows through the open chat`);
};

const SHOWN = [
  ['light', 'light'],
  ['dark', 'dark'],
  ['paper', 'light'],
] as const;

const frameOf = async (page: Page) => {
  for (let tries = 0; tries < 200; tries += 1) {
    const found = page.frames().find((frame) => frame !== page.mainFrame());
    if (found !== undefined) return found;
    await page.waitForTimeout(50);
  }
  throw new Error('the Hub drew no frame');
};

const show = async (page: Page, frame: Frame, at: string, theme: string) => {
  await page.evaluate((wanted) => (window as any).look.theme(wanted), theme);
  try {
    await frame.waitForFunction(
      (wanted) =>
        document.documentElement.getAttribute('data-ui-theme') === wanted,
      theme,
      { timeout: 10_000 },
    );
  } catch {
    fail(`${at}: the page never showed ${theme}`);
  }
  await page.waitForTimeout(400);
};

const shoot = async (page: Page, name: string) => {
  const path = join(OUT, `${name}.png`);
  await page.screenshot({ path });
  say(`→ ${path}`);
};

interface Scenario {
  readonly name: string;
  readonly open: Open;
  readonly fake: boolean;
}

const look = async (browser: Browser, { name, open, fake }: Scenario) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: browser.browserType() === webkit ? 2 : 1,
    colorScheme: 'dark',
  });
  if (fake)
    await context.addInitScript((plugin) => {
      try {
        sessionStorage.setItem(`connect:fake:${plugin}`, 'on');
      } catch {}
    }, open.plugin);
  try {
    const page = await context.newPage();
    page.on('pageerror', (error) => {
      if (
        !error.message.includes('Protocols, domains, and ports must match') &&
        !error.message.includes('lacks the "allow-same-origin" flag')
      )
        fail(`${name}: the page threw ${error.message}`);
    });
    await page.goto(HUB);
    await page.evaluate(() => (window as any).look.theme('light'));
    await page.evaluate((given) => (window as any).look.open(given), open);
    const frame = await frameOf(page);
    for (const [theme, scheme] of SHOWN) {
      await show(page, frame, name, theme);
      check(`${name} [${theme}]`, await seenIn(frame), theme, scheme);
      await shoot(page, `${name}-${theme}`);
    }
    await frame.click('[data-slot="launcher-button"]');
    if (fake) {
      await frame.waitForTimeout(800);
      await frame.fill('textarea[name="text"]', 'What can you do here?');
      await frame.press('textarea[name="text"]', 'Enter');
      await frame.waitForTimeout(3_000);
    }
    for (const [theme, scheme] of SHOWN.slice(0, 2)) {
      await show(page, frame, name, theme);
      const seen = await seenIn(frame);
      check(`${name} [${theme}, chat]`, seen, theme, scheme);
      checkChat(`${name} [${theme}, chat]`, seen);
      await shoot(page, `${name}-${theme}-chat`);
    }
  } finally {
    await context.close();
  }
};

const LAUNCH: Record<string, () => Promise<Browser>> = {
  chrome: () => chromium.launch({ channel: 'chrome' }),
  webkit: () => webkit.launch(),
};

const TITLES: Record<string, string> = {
  todos: 'Todos',
  'local-ai-explainer': 'AI Explainer',
};

const scenariosIn = (browser: string): ReadonlyArray<Scenario> =>
  PLUGINS.flatMap((plugin) =>
    loadersIn(browser).flatMap((loader) => {
      const open: Open = {
        plugin,
        title: TITLES[plugin] ?? plugin,
        loader,
        served: `${SERVED}/${plugin}/`,
      };
      const name = `${browser}-${plugin}-${loader}`;
      return loader === 'native' && plugin === 'local-ai-explainer'
        ? [
            { name, open, fake: false },
            { name: `${name}-fake`, open, fake: true },
          ]
        : [{ name, open, fake: false }];
    }),
  );

try {
  for (const which of BROWSERS) {
    const launch = LAUNCH[which];
    if (launch === undefined) throw new Error(`No browser ${which}`);
    const browser = await launch();
    try {
      for (const scenario of scenariosIn(which)) {
        say(scenario.name);
        await look(browser, scenario);
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  hub.server.close();
  plugins.server.close();
}

if (failures.length > 0) {
  console.error(`frame:look: ${failures.length} failed`);
  process.exit(1);
}
say(`every page wore the Hub's theme; screenshots in ${OUT}`);
