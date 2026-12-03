import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi } from 'vitest';

const encoder = new TextEncoder();

export const sha256 = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex');

export interface Built {
  readonly hash: string;
  readonly files: Record<string, Uint8Array>;
}

export const buildPackage = (
  name: string,
  options: {
    readonly about?: string;
    readonly ui?: boolean;
    readonly html?: boolean;
    readonly server?: string;
  } = {},
): Built => {
  const files: Record<string, Uint8Array> = {
    'server.mjs': encoder.encode(options.server ?? `export default '${name}';`),
  };
  if (options.ui) {
    files['ui.mjs'] = encoder.encode(`export const ui = '${name}';`);
    files['ui.css'] = encoder.encode(`.${name} { color: red; }`);
  }
  if (options.html) files['ui.html'] = encoder.encode(`<p>${name}</p>`);
  const manifest = encoder.encode(
    JSON.stringify({
      name,
      about: options.about ?? `The ${name} Plugin.`,
      mcp: false,
      minConnect: '0.1.0',
      files: Object.fromEntries(
        Object.entries(files).map(([file, bytes]) => [file, sha256(bytes)]),
      ),
    }),
  );
  files['plugin.json'] = manifest;
  return { hash: sha256(manifest), files };
};

export const writePackage = (folder: string, built: Built) => {
  mkdirSync(folder, { recursive: true });
  for (const [file, bytes] of Object.entries(built.files))
    writeFileSync(join(folder, file), bytes);
};

export const ORIGIN = 'https://registry.test';

export const serve = (handler: (request: Request) => Promise<Response>) => {
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve().then(() => handler(new Request(input, init))),
  );
  return ORIGIN;
};
