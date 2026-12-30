import { Effect } from 'effect';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { View } from '../../../renderers/react/view/public.ts';
import { registry } from '../../../shared/app/index.ts';
import { Locator, Scene, Step } from '../../index.ts';
import { MacLive, OfficeLive, desk, office, officeWorld } from './app.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });

const MacView = View.make(MacLive, (self) => (
  <section>
    <h2>{self.model.name}</h2>
    <button onClick={() => self.send({ _tag: 'RemoveAsked' })}>
      Remove {self.model.name}
    </button>
  </section>
));

const OfficeView = View.make(OfficeLive, () => <h1>The office</h1>);

const mac = Scene.for(MacLive, { view: MacView });

const world = officeWorld([
  office.opens('opens', {
    see: [Locator.role('heading', { name: 'The office' })],
    next: [
      office.child('desk', [
        desk('has a Mac', {
          next: [
            desk.child('macs', 'mac', [
              mac.isolated('Online, as Ada', {
                input: { name: 'mac' },
                props: { online: true },
                see: [Locator.role('heading', { name: 'mac' })],
                next: [
                  mac('removes it', {
                    steps: [
                      Step.click(
                        Locator.role('button', { name: 'Remove mac' }),
                      ),
                    ],
                    emitted: [{ _tag: 'Removed', name: 'mac' }],
                  }),
                ],
              }),
            ]),
          ],
        }),
      ]),
    ],
  }),
]);

let element: HTMLDivElement;
let root: Root;
let attached = 0;

const App = View.app(OfficeView, {
  layer: world.layer,
  attach: [
    () => {
      attached += 1;
      return () => void (attached -= 1);
    },
  ],
});

beforeEach(() => {
  registry.clear();
  element = document.createElement('div');
  document.body.append(element);
  root = createRoot(element);
  root.render(<App />);
});

afterEach(() => {
  root.unmount();
  element.remove();
});

const mounted = async () => {
  for (let tries = 0; tries < 50 && !registry.app('Office'); tries++)
    await new Promise((done) => setTimeout(done, 0));
  return registry.app('Office')!;
};

describe('Scene.stage, with an Actor alone', () => {
  it('draws it with its View in place of the app, and the app again after', async () => {
    const app = await mounted();
    const stage = Scene.stage(app, world);

    const alone = await Effect.runPromise(
      Scene.play(stage, 'Mac:online-as-ada/removes-it'),
    );
    expect(alone.failure).toBeNull();
    expect(app.runtime?.actor).toBe(MacLive);
    expect(element.querySelector('h2')?.textContent).toBe('mac');
    expect(element.querySelector('h1')).toBeNull();
    expect(attached).toBe(1);

    const back = await Effect.runPromise(Scene.play(stage, 'opens'));
    expect(back.failure).toBeNull();
    expect(app.runtime?.actor).toBe(OfficeLive);
    expect(element.querySelector('h1')?.textContent).toBe('The office');
    expect(element.querySelector('h2')).toBeNull();
    expect(attached).toBe(1);
  });
});
