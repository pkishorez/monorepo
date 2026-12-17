import { afterEach, expect, it } from 'vitest';
import {
  FakeContainer,
  FakeWorker,
} from '../../../shared/pwa/page/tests/fake-browser.ts';
import type { RendererUnderTest } from '../renderer.ts';
import { stageOf, textOf } from '../stage.ts';

export const pwaSuite = <Node>(renderer: RendererUnderTest<Node>) => {
  const { html, flush, pwa } = renderer;
  const stage = stageOf(renderer);

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  const withServiceWorker = () => {
    const container = new FakeContainer();
    Object.defineProperty(navigator, 'serviceWorker', {
      value: container,
      configurable: true,
    });
    return container;
  };

  it('is Unsupported and online on a server', () => {
    expect(textOf(html(pwa()))).toBe('Unsupported true');
  });

  it('registers the Service Worker once on the page, and draws its status as it changes', async () => {
    const container = withServiceWorker();
    const worker = new FakeWorker();
    container.registration.installing = worker;
    await stage.show(pwa());
    await stage.until(() => stage.text() === 'Installing true');
    expect(container.register).toHaveBeenCalledOnce();
    await flush(() => {
      container.registration.installing = null;
      container.registration.active = worker;
      container.controller = worker;
      container.dispatchEvent(new Event('controllerchange'));
    });
    await stage.until(() => stage.text() === 'Ready true');
  });

  it('draws whether the browser is online, as it changes', async () => {
    await stage.show(pwa());
    await flush(() => window.dispatchEvent(new Event('offline')));
    await stage.until(() => stage.text() === 'Unsupported false');
    await flush(() => window.dispatchEvent(new Event('online')));
    await stage.until(() => stage.text() === 'Unsupported true');
  });
};
