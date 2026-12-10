import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The folder holding the app's package.json: two up from this file in the repo, one up from the bundle.
const findApp = (from: string): string =>
  existsSync(join(from, 'package.json')) || dirname(from) === from
    ? from
    : findApp(dirname(from));

export const appDir = findApp(dirname(fileURLToPath(import.meta.url)));

export const decksDir = (env = process.env) => {
  const own = env['SLIDES_DECKS_DIR'];
  if (own && isAbsolute(own)) return own;
  const data = env['XDG_DATA_HOME'];
  const base =
    data && isAbsolute(data) ? data : join(homedir(), '.local', 'share');
  return join(base, 'kestack', 'slides');
};

export interface DeckEntry {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly changedAt: number;
  /** When `deck build` last wrote dist/, or null before the first build. */
  readonly builtAt: number | null;
}

const quoted = (source: string, key: string) => {
  const found = new RegExp(
    `${key}\\s*:\\s*(['"\`])((?:\\\\.|(?!\\1).)*)\\1`,
  ).exec(source);
  return found?.[2];
};

const titleOf = (id: string) =>
  id
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(' ');

const newestIn = (folder: string): number => {
  let newest = statSync(folder).mtimeMs;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (
      entry.name.startsWith('.') ||
      entry.name === 'node_modules' ||
      entry.name === 'dist'
    )
      continue;
    const path = join(folder, entry.name);
    newest = Math.max(
      newest,
      entry.isDirectory() ? newestIn(path) : statSync(path).mtimeMs,
    );
  }
  return newest;
};

const builtAt = (deck: string) => {
  const page = join(deck, 'dist', 'index.html');
  return existsSync(page) ? statSync(page).mtimeMs : null;
};

export const listDecks = (root: string): ReadonlyArray<DeckEntry> => {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !entry.name.startsWith('.') &&
        existsSync(join(root, entry.name, 'deck.ts')),
    )
    .map((entry) => {
      const path = join(root, entry.name);
      const source = readFileSync(join(path, 'deck.ts'), 'utf8');
      return {
        id: entry.name,
        title: quoted(source, 'title') ?? titleOf(entry.name),
        description: quoted(source, 'description') ?? '',
        path,
        changedAt: newestIn(path),
        builtAt: builtAt(path),
      };
    })
    .sort((a, b) => b.changedAt - a.changedAt);
};

const agentGuide = () =>
  readFileSync(join(appDir, 'decks', 'tool', 'SKILL.md'), 'utf8');

// The toolchain lives in the repo (`tools`), never in the app: the editor config points there.
const editorConfig = (tools: string) =>
  `${JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        module: 'preserve',
        moduleResolution: 'bundler',
        jsx: 'react-jsx',
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        allowImportingTsExtensions: true,
        lib: ['ESNext', 'DOM', 'DOM.Iterable'],
        // No baseUrl (newer TypeScript refuses it): absolute paths, so React, three and their types come from the repo.
        paths: {
          '@slides/kit': [join(tools, 'decks', 'kit', 'index.ts')],
          '*': [
            join(tools, 'node_modules', '@types', '*'),
            join(tools, 'node_modules', '*'),
          ],
        },
        types: [],
      },
      include: ['*/**/*.ts', '*/**/*.tsx'],
      exclude: ['_*', '*/dist'],
    },
    null,
    2,
  )}\n`;

const shortcut = (tools: string) =>
  `#!/bin/sh
# Builds and previews the Decks in this folder with the toolchain in the Slides repo.
exec "${join(tools, 'node_modules', '.bin', 'tsx')}" "${join(tools, 'decks', 'tool', 'cli.ts')}" --root "$(cd "$(dirname "$0")" && pwd)" "$@"
`;

/**
 * Seeds an empty Decks folder with the built sample Decks and writes what agents read.
 * `tools` is the repo's apps/slides, where `deck dev` and `deck build` run; without it
 * (a copied app with no repo) the folder gets no `./deck` shortcut.
 */
export const prepareDecks = (root: string, tools: string | null) => {
  mkdirSync(root, { recursive: true });
  if (listDecks(root).length === 0) {
    for (const entry of readdirSync(join(appDir, 'decks', 'samples'), {
      withFileTypes: true,
    })) {
      if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
      cpSync(
        join(appDir, 'decks', 'samples', entry.name),
        join(root, entry.name),
        {
          recursive: true,
        },
      );
    }
  }
  const skill = join(root, '.claude', 'skills', 'slides-deck');
  mkdirSync(skill, { recursive: true });
  writeFileSync(join(skill, 'SKILL.md'), agentGuide());
  writeFileSync(join(root, 'AGENTS.md'), agentGuide());
  writeFileSync(join(root, 'CLAUDE.md'), '@AGENTS.md\n');
  rmSync(join(root, '.slides', 'styles.css'), { force: true });
  if (tools === null || !existsSync(join(tools, 'decks', 'tool'))) return;
  writeFileSync(join(root, 'tsconfig.json'), editorConfig(tools));
  writeFileSync(join(root, 'deck'), shortcut(tools), { mode: 0o755 });
};
