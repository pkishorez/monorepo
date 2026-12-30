import { Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { expect, it } from 'vitest';
import { Browsers } from '../../../services/browsers/contract/index.js';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';
import { Playwright } from '../../../services/playwright/contract/index.js';
import { pretendPlaywright } from '../../../services/playwright/tests/pretend.js';
import { inspectorPath, picturePath } from '../contract/index.js';
import { browserRoutes } from '../real/index.js';

const ID = 'browser-1.web.main.shop';

const withRoutes = async (
  play: (
    get: (path: string, from?: string) => Promise<Response>,
  ) => Promise<void>,
) => {
  const page = Effect.flatMap(Playwright, ({ open }) =>
    open({ kind: 'Chrome', program: '', profile: '', url: 'https://web' }),
  );
  const browsers = Layer.effect(Browsers)(
    Effect.map(page, (opened) =>
      Browsers.of({
        list: Effect.succeed([]),
        open: () => Effect.die('not here'),
        close: () => Effect.void,
        closeAll: () => Effect.void,
        reloadAll: () => Effect.void,
        settle: () => Effect.void,
        screenshot: () => Effect.succeed(''),
        log: () => Effect.succeed({ text: '', end: 0 }),
        page: (id) =>
          id === ID
            ? Effect.succeed(opened)
            : Effect.fail(new InstanceRefused({ message: `no ${id}` })),
      }),
    ),
  ).pipe(Layer.provide(pretendPlaywright().layer));
  const { handler, dispose } = HttpRouter.toWebHandler(
    browserRoutes.pipe(Layer.provide(browsers)),
    { disableLogger: true },
  );
  await play((path, from = 'same-origin') =>
    handler(
      new Request(`http://devtools${path}`, {
        headers: { 'sec-fetch-site': from },
      }),
    ),
  );
  await dispose();
};

it('sends the head of the next picture right behind each one, since Chrome shows a picture only then', () =>
  withRoutes(async (get) => {
    const answer = await get(picturePath(ID));
    expect(answer.headers.get('content-type')).toBe(
      'multipart/x-mixed-replace; boundary=picture',
    );
    const reader = answer.body!.getReader();
    let read = '';
    while (!/one[^]*\r\n\r\n$/.test(read))
      read += new TextDecoder().decode((await reader.read()).value);
    const head = '--picture\r\nContent-Type: image/jpeg\r\n\r\n';
    expect(read).toBe(`${head}one\r\n${head}`);
    await reader.cancel();
  }));

it('leads to Chrome’s own view, and says when a browser is not there', () =>
  withRoutes(async (get) => {
    const answer = await get(inspectorPath(ID));
    expect(answer.status).toBe(302);
    expect(answer.headers.get('location')).toBe('http://127.0.0.1:9/inspector');
    const framed = await get(inspectorPath(ID), 'cross-site');
    expect(framed.status).toBe(404);
    const missing = await get(picturePath('browser-9'));
    expect(missing.status).toBe(404);
    expect(await missing.text()).toBe('no browser-9');
  }));
