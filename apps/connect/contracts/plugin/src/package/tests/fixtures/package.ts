import { createHash } from 'node:crypto';

const encoder = new TextEncoder();

export const sha256 = (bytes: Uint8Array) =>
  createHash('sha256').update(bytes).digest('hex');

export interface Built {
  readonly hash: string;
  readonly files: Record<string, Uint8Array>;
}

export const buildPackage = (
  name: string,
  options: { readonly about?: string; readonly ui?: boolean } = {},
): Built => {
  const files: Record<string, Uint8Array> = {
    'server.mjs': encoder.encode(`export default '${name}';`),
  };
  if (options.ui) {
    files['ui.mjs'] = encoder.encode(`export const ui = '${name}';`);
    files['ui.css'] = encoder.encode(`.${name} { color: red; }`);
  }
  const manifest = encoder.encode(
    JSON.stringify({
      name,
      about: options.about ?? `The ${name} Plugin.`,
      mcp: false,
      contracts: { hostApi: 1 },
      files: Object.fromEntries(
        Object.entries(files).map(([file, bytes]) => [file, sha256(bytes)]),
      ),
    }),
  );
  files['plugin.json'] = manifest;
  return { hash: sha256(manifest), files };
};
