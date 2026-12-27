import { describe, expect, it } from 'vitest';
import { bytesOf, fakeBrowser, fakeServer, sha256Of } from './fakes.ts';

const film = {
  id: 'film',
  url: 'https://files.test/film.mp4',
  title: 'Film',
  sha256: null,
};

const setUp = (size?: number) => {
  const server = fakeServer(size);
  const browser = fakeBrowser(server.get);
  const saved = async () => {
    const file = await browser.files.openFile('film');
    return file === null ? null : new Uint8Array(await file.arrayBuffer());
  };
  return { server, browser, saved, ...browser.openPage() };
};

const isDone = (one?: { state: string }) => one?.state === 'Done';
const isFailed = (one?: { state: string }) => one?.state === 'Failed';

const pausedPartWay = async (all: ReturnType<typeof setUp>) => {
  all.server.served.holdAt = 2000;
  await all.plugin.start(film);
  await all.until('film', (one) => (one?.total ?? 0) > 0);
  await new Promise((resolve) => setTimeout(resolve, 20));
  await all.plugin.pause(film);
  await all.until('film', (one) => one?.state === 'Paused');
  await expect
    .poll(async () => (await all.saved())?.byteLength ?? 0)
    .toBeGreaterThan(0);
  all.server.served.holdAt = null;
};

describe('downloads in a page', () => {
  it('saves the whole file and gives its address', async () => {
    const all = setUp();
    await all.plugin.start(film);
    expect(await all.until('film', isDone)).toMatchObject({
      done: 5000,
      total: 5000,
      title: 'Film',
    });
    expect(await all.saved()).toEqual(all.server.served.bytes);
    expect(await all.plugin.url(film)).toEqual({ url: 'blob:it' });
  });

  it('keeps an empty file', async () => {
    const all = setUp(0);
    await all.plugin.start(film);
    await all.until('film', isDone);
    expect((await all.saved())?.byteLength).toBe(0);
  });

  it('carries on from where it was paused', async () => {
    const all = setUp();
    await pausedPartWay(all);
    await all.plugin.resume(film);
    await all.until('film', isDone);
    expect(all.server.asked).toEqual([null, 'bytes=2000-']);
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('starts over when the server cannot carry on', async () => {
    const all = setUp();
    await pausedPartWay(all);
    all.server.served.ranges = false;
    await all.plugin.resume(film);
    await all.until('film', isDone);
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('never joins two editions of a file', async () => {
    const all = setUp();
    await pausedPartWay(all);
    all.server.served.bytes = bytesOf(4000, 9);
    all.server.served.etag = '"two"';
    await all.plugin.resume(film);
    await all.until('film', isDone);
    expect(await all.saved()).toEqual(bytesOf(4000, 9));
  });

  it('starts over when the file is now shorter than what it has', async () => {
    const all = setUp();
    await pausedPartWay(all);
    all.server.served.bytes = bytesOf(1000, 9);
    all.server.served.etag = '"two"';
    await all.plugin.resume(film);
    await all.until('film', isDone);
    expect(await all.saved()).toEqual(bytesOf(1000, 9));
  });

  it('carries on by itself when the connection is cut', async () => {
    const all = setUp();
    all.server.served.cutAfter = [1000, 1500];
    await all.plugin.start(film);
    await all.until('film', isDone);
    expect(all.server.asked).toEqual([null, 'bytes=1000-', 'bytes=2500-']);
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('gives up when the connection never brings anything', async () => {
    const all = setUp();
    all.server.served.cutAfter = Array.from({ length: 50 }, () => 0);
    await all.plugin.start(film);
    expect((await all.until('film', isFailed))?.why).toBe('cut');
    expect(all.server.asked).toHaveLength(6);
  });

  it('keeps what it has when the server refuses, and resumes later', async () => {
    const all = setUp();
    await pausedPartWay(all);
    all.server.served.status = 503;
    await all.plugin.resume(film);
    expect((await all.until('film', isFailed))?.why).toBe('HTTP 503');
    all.server.served.status = null;
    await all.plugin.resume(film);
    await all.until('film', isDone);
    expect(all.server.asked.at(-1)).toBe('bytes=2000-');
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('checks the file against its sha256', async () => {
    const all = setUp();
    const sha256 = await sha256Of(all.server.served.bytes);
    await all.plugin.start({ ...film, sha256 });
    await all.until('film', isDone);
    await all.plugin.start({ ...film, id: 'wrong', sha256: '00' });
    expect((await all.until('wrong', isFailed))?.why).toMatch(/not the one/);
    expect(await all.browser.files.openFile('wrong')).toBeNull();
  });

  it('downloads once however often it is started', async () => {
    const all = setUp();
    await Promise.all([all.plugin.start(film), all.plugin.start(film)]);
    await all.until('film', isDone);
    await all.plugin.start(film);
    expect(all.server.asked).toHaveLength(1);
  });

  it('carries on at the new address of a file that moved', async () => {
    const all = setUp();
    const moved = 'https://moved.test/film.mp4?key=two';
    all.server.served.holdAt = 2000;
    await all.plugin.start({ ...film, url: `${film.url}?key=one` });
    await all.until('film', (one) => (one?.total ?? 0) > 0);
    await new Promise((resolve) => setTimeout(resolve, 20));
    all.server.served.holdAt = null;
    await all.plugin.start({ ...film, url: moved });
    await all.until('film', isDone);
    expect(all.server.asked).toEqual([null, 'bytes=2000-']);
    expect(all.server.askedAt.at(-1)).toBe(moved);
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('forgets the query of a finished address, where a key may be', async () => {
    const all = setUp();
    await all.plugin.start({ ...film, url: `${film.url}?key=secret` });
    expect((await all.until('film', isDone))?.url).toBe(film.url);
    expect(
      all.browser.storage.getItem(all.browser.storage.key(0)!),
    ).not.toMatch(/secret/);
  });

  it('gives the file itself', async () => {
    const all = setUp();
    await all.plugin.start(film);
    await all.until('film', isDone);
    const file = await all.plugin.file(film);
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(
      all.server.served.bytes,
    );
  });

  it('ends whole however fast it is paused and resumed', async () => {
    const all = setUp(20_000);
    await all.plugin.start(film);
    for (let turn = 0; turn < 10; turn += 1) {
      await all.plugin.pause(film);
      await all.plugin.resume(film);
    }
    await all.until('film', isDone);
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('removes a download and its file, even part way', async () => {
    const all = setUp();
    all.server.served.holdAt = 1000;
    await all.plugin.start(film);
    await all.until('film', (one) => (one?.total ?? 0) > 0);
    await all.plugin.remove(film);
    expect(await all.plugin.list()).toEqual({ downloads: [] });
    expect(await all.saved()).toBeNull();
    await expect(all.plugin.url(film)).rejects.toMatchObject({
      code: 'NotFound',
    });
  });

  it('refuses an address that is not http and a file that is not done', async () => {
    const all = setUp();
    await expect(
      all.plugin.start({ ...film, url: 'file:///etc/passwd' }),
    ).rejects.toMatchObject({ code: 'Failed' });
    all.server.served.holdAt = 1000;
    await all.plugin.start(film);
    await expect(all.plugin.url(film)).rejects.toMatchObject({
      code: 'NotDone',
    });
  });

  it('a page opened later carries on what another left', async () => {
    const all = setUp();
    all.server.served.cutAfter = [1000];
    all.server.served.holdAt = null;
    await pausedPartWay(all);
    const [key] = [all.browser.storage.key(0)!];
    const kept = JSON.parse(all.browser.storage.getItem(key)!);
    all.browser.storage.setItem(
      key,
      JSON.stringify({ ...kept, state: 'Downloading' }),
    );
    const later = all.browser.openPage();
    await later.until('film', isDone);
    expect(all.server.asked.at(-1)).toMatch(/^bytes=/);
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('a page that is closed stops, and one still open carries on', async () => {
    const all = setUp();
    const other = all.browser.openPage();
    all.server.served.holdAt = 2000;
    await all.plugin.start(film);
    await all.until('film', (one) => (one?.total ?? 0) > 0);
    all.plugin.close();
    all.server.served.holdAt = null;
    await other.until('film', isDone);
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('a pause in one tab stops the download in another', async () => {
    const all = setUp();
    all.server.served.holdAt = 1000;
    await all.plugin.start(film);
    const other = all.browser.openPage();
    await other.plugin.pause(film);
    all.server.served.holdAt = null;
    await other.plugin.resume(film);
    await other.until('film', isDone);
    expect(await all.saved()).toEqual(all.server.served.bytes);
  });

  it('a removal by one part of a page ends the download of another at once', async () => {
    const all = setUp();
    all.server.served.holdAt = 1000;
    await all.plugin.start(film);
    await all.until('film', (one) => (one?.total ?? 0) > 0);
    const other = all.browser.openPage();
    await other.plugin.remove(film);
    expect(await all.plugin.list()).toEqual({ downloads: [] });
    expect(await all.saved()).toBeNull();
  });
});
