import { describe, expect, it } from 'vitest';
import {
  contentTypeOf,
  fileOfPath,
  filePath,
  fileResponse,
  fileUrl,
  IMMUTABLE,
} from '../packages.js';

const HASH = 'b'.repeat(64);

describe('Package paths', () => {
  it('names a file of a Package by its hash, and reads it back', () => {
    expect(filePath(HASH, 'ui.mjs')).toBe(`/registry/packages/${HASH}/ui.mjs`);
    expect(fileUrl('https://a.example/', HASH, 'plugin.json')).toBe(
      `https://a.example/registry/packages/${HASH}/plugin.json`,
    );
    expect(fileOfPath(filePath(HASH, 'server.mjs'))).toEqual({
      hash: HASH,
      file: 'server.mjs',
    });
  });

  it('reads no file from a path that is not one', () => {
    for (const wrong of [
      `/registry/packages/${HASH}/other.js`,
      `/registry/packages/${HASH}/ui.html`,
      `/registry/packages/${HASH.toUpperCase()}/ui.mjs`,
      `/registry/packages/${HASH}/ui.mjs/more`,
      `/registry/packages/../ui.mjs`,
      '/registry/rpc',
    ])
      expect(fileOfPath(wrong)).toBeNull();
  });

  it('types each file it serves', () => {
    expect(contentTypeOf('server.mjs')).toMatch(/^text\/javascript/);
    expect(contentTypeOf('ui.css')).toMatch(/^text\/css/);
    expect(contentTypeOf('plugin.json')).toMatch(/^application\/json/);
    expect(contentTypeOf('icon.svg')).toBe('image/svg+xml');
  });

  it('answers a file for good, an icon sandboxed, and nothing with a 404', async () => {
    const icon = fileResponse({
      body: new TextEncoder().encode('<svg/>'),
      size: 6,
      contentType: contentTypeOf('icon.svg'),
      cacheControl: IMMUTABLE,
    });
    expect(icon.headers.get('cache-control')).toBe(IMMUTABLE);
    expect(icon.headers.get('content-security-policy')).toBe('sandbox');
    expect(icon.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await icon.text()).toBe('<svg/>');
    expect(fileResponse(null).status).toBe(404);
  });
});
