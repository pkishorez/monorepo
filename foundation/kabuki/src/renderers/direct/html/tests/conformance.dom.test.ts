import { describe } from 'vitest';
import type { BrowserRenderer } from '../../../tests/renderer.ts';
import { appSuite } from '../../../tests/suites/app.ts';
import { routingSuite } from '../../../tests/suites/routing.ts';
import { viewSuite } from '../../../tests/suites/view.ts';
import { appOf, mountRoot } from '../view/index.ts';
import { Kabuki } from '../view/public.ts';
import type { Root, ViewOf } from '../view/types.ts';
import { App, Bare } from './routed.ts';
import { views } from './views.ts';

const direct: BrowserRenderer<Root<any>> = {
  name: 'direct',
  views,
  routed: { app: App, bare: Bare },
  app: (view, setup) => appOf(view as ViewOf<any>, setup),
  kabuki: (of, view) => Kabuki({ of, view: view as ViewOf<any> }),
  mount(host, node) {
    let mounted = mountRoot(host, node);
    return {
      unmount: () => mounted.unmount(),
      redraw(next) {
        mounted.unmount();
        mounted = mountRoot(host, next);
      },
    };
  },
  async flush(work) {
    await work?.();
    await new Promise((done) => setTimeout(done, 0));
  },
};
describe('Direct draws Views', () => viewSuite(direct));
describe('Direct runs an app', () => appSuite(direct));
describe('Direct draws Routes', () => routingSuite(direct));
