import { Effect, Exit } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAVE_FILE_MAX } from '@kestack/connect-host-contract';
import { downloadHere, openOutside, shareOrDownload } from '../outside.ts';

const NOTE = {
  name: 'Lesson one.txt',
  type: 'text/plain;charset=utf-8',
  bytes: new TextEncoder().encode('hello'),
};

const clicked = () => {
  const seen: Array<{ readonly href: string; readonly download: string }> = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    seen.push({ href: this.href, download: this.download });
  });
  return seen;
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const CONNECT = 'https://connect.kishore.test';

describe('a link the page asks the Hub to open', () => {
  it('opens an https link in a new tab, with no way back to the Hub', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await Effect.runPromise(openOutside('https://example.com/post', CONNECT));
    expect(open).toHaveBeenCalledWith(
      'https://example.com/post',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('never opens a link that is not http or https', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    for (const url of [
      'javascript:alert(1)',
      'blob:x',
      'kestack-page://a.kestack-page.invalid/',
    ])
      expect(
        Exit.isFailure(await Effect.runPromiseExit(openOutside(url, CONNECT))),
      ).toBe(true);
    expect(open).not.toHaveBeenCalled();
  });

  it('never opens Connect itself, where the User is signed in: not Cloud, not this page, not the Hub on the phone', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    for (const url of [
      `${CONNECT}/p/todos/c/c1/files/page.html`,
      `${CONNECT}/p/todos/file/token`,
      `${location.origin}/anything`,
      'https://kestack-page.invalid/',
      'https://CONNECT.kishore.test:443/p/todos/file/token',
    ])
      expect([
        url,
        Exit.isFailure(await Effect.runPromiseExit(openOutside(url, CONNECT))),
      ]).toEqual([url, true]);
    expect(open).not.toHaveBeenCalled();
  });
});

describe('a file the page asks the Hub to save', () => {
  it('downloads it under its own name on the web', async () => {
    const seen = clicked();
    await Effect.runPromise(downloadHere(NOTE));
    expect(seen).toHaveLength(1);
    expect(seen[0]?.download).toBe('Lesson one.txt');
    expect(seen[0]?.href.startsWith('blob:')).toBe(true);
    expect(document.querySelector('a[download]')).toBeNull();
  });

  it('refuses a file too big, or named with a folder', async () => {
    const seen = clicked();
    for (const file of [
      { ...NOTE, bytes: new Uint8Array(SAVE_FILE_MAX + 1) },
      { ...NOTE, name: '../escape.txt' },
    ])
      expect(
        Exit.isFailure(await Effect.runPromiseExit(downloadHere(file))),
      ).toBe(true);
    expect(seen).toEqual([]);
  });

  it('offers the share sheet in the phone app, and a cancel is no failure', async () => {
    const share = vi.fn(() =>
      Promise.reject(new DOMException('closed', 'AbortError')),
    );
    vi.stubGlobal('navigator', { share, canShare: () => true });
    const seen = clicked();
    await Effect.runPromise(shareOrDownload(NOTE));
    expect(share).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([]);
  });

  it('downloads it in the phone app when the sheet takes no files', async () => {
    vi.stubGlobal('navigator', { share: vi.fn(), canShare: () => false });
    const seen = clicked();
    await Effect.runPromise(shareOrDownload(NOTE));
    expect(seen).toHaveLength(1);
  });
});
