import { Effect } from 'effect';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Runtime } from '../../../core/index.ts';
import { Kabuki, View } from '../../../renderers/react/view/public.ts';
import { Locator, Scene, Step } from '../../index.ts';
import { MacLive, OfficeLive, desk, mac, office, officeWorld } from './app.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });

const MacView = View.make(MacLive, (self) => (
  <section>
    <h2>{self.model.name}</h2>
    <p role="status">{self.model.user ?? 'nobody'}</p>
    <label htmlFor="name">Name</label>
    <input
      id="name"
      value={self.model.name}
      onChange={(event) =>
        self.send({ _tag: 'Renamed', name: event.target.value })
      }
    />
    <button
      disabled={!self.props.online}
      onClick={() => self.send({ _tag: 'RemoveAsked' })}
    >
      Remove {self.model.name}
    </button>
    <p hidden>Secret</p>
  </section>
));

let element: HTMLDivElement;
let root: Root;

beforeEach(() => {
  element = document.createElement('div');
  document.body.append(element);
  root = createRoot(element);
});

afterEach(() => {
  root.unmount();
  element.remove();
});

const remove = Locator.role('button', { name: 'Remove mac' });

const world = officeWorld([
  office.opens('opens', {
    next: [
      office.child('desk', [
        desk('has a Mac', {
          next: [
            desk.child('macs', 'mac', [
              mac.isolated('Online, as Ada', {
                input: { name: 'mac' },
                props: { online: true },
                steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
                see: [
                  Locator.role('heading', { name: 'mac' }),
                  Locator.role('status').hasText('Ada'),
                  Locator.label('Name').hasValue('mac'),
                  Locator.text('Secret').absent(),
                ],
                next: [
                  mac('removes it', {
                    steps: [Step.click(remove)],
                    emitted: [{ _tag: 'Removed', name: 'mac' }],
                  }),
                  mac('renames it', {
                    steps: [Step.type(Locator.label('Name'), 'pc')],
                    expect: (one) => one.model.name === 'pc',
                    see: [
                      Locator.role('textbox', { name: 'Name' }).hasValue('pc'),
                      Locator.role('button', { name: 'Remove pc' }),
                    ],
                    emitted: [{ _tag: 'Renamed', name: 'pc' }],
                  }),
                  mac('goes offline', {
                    steps: [mac.props({ online: false })],
                    see: [remove.disabled()],
                    next: [
                      mac('removes it anyway', { steps: [Step.click(remove)] }),
                    ],
                  }),
                  mac('looks for what is not there', {
                    see: [Locator.role('button', { name: 'Keep' })],
                  }),
                  mac('clicks what is not there', {
                    steps: [Step.click(Locator.text('Keep'))],
                  }),
                  mac('types into a heading', {
                    steps: [Step.type(Locator.role('heading'), 'pc')],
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

const play = (id: string, timeout = 500) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const stage = yield* Scene.headless(OfficeLive, world, {
          screen: {
            element,
            draw: (runtime) =>
              root.render(
                <Kabuki
                  of={runtime as Runtime<typeof MacLive>}
                  view={MacView}
                />,
              ),
          },
        });
        return yield* Scene.play(stage, id, { timeout });
      }),
    ),
  );

const ONLINE = 'Mac:online-as-ada';

describe('View steps and see, on a screen', () => {
  it('see what the View draws, waiting until it holds', async () => {
    const report = await play(ONLINE);
    expect(report.failure).toBeNull();
    expect(report.scenes[0]?.expect).toBe('held');
    expect(element.querySelector('h2')?.textContent).toBe('mac');
  });

  it('click as a person would, and the View Sends', async () => {
    const report = await play(`${ONLINE}/removes-it`);
    expect(report.failure).toBeNull();
    expect(report.scenes[1]?.steps).toEqual([
      { label: 'click button "Remove mac"', ok: true },
    ]);
  });

  it('type into a field, as a person would', async () => {
    const report = await play(`${ONLINE}/renames-it`);
    expect(report.failure).toBeNull();
    expect(report.scenes[1]?.steps).toEqual([
      { label: 'type "pc" into label "Name"', ok: true },
    ]);
  });

  it('see a button disabled, and fail to click it', async () => {
    expect((await play(`${ONLINE}/goes-offline`)).failure).toBeNull();
    const report = await play(`${ONLINE}/goes-offline/removes-it-anyway`, 50);
    expect(report.failure).toEqual({
      scene: `${ONLINE}/goes-offline/removes-it-anyway`,
      step: 0,
      reason: 'button "Remove mac" is disabled',
      address: 'Mac',
    });
  });

  it('fail, saying what is not there', async () => {
    expect(
      (await play(`${ONLINE}/looks-for-what-is-not-there`, 50)).failure,
    ).toEqual({
      scene: `${ONLINE}/looks-for-what-is-not-there`,
      step: null,
      reason: 'see did not hold within 50ms: no button "Keep"',
      address: 'Mac',
    });
    expect(
      (await play(`${ONLINE}/clicks-what-is-not-there`, 50)).failure?.reason,
    ).toBe('no text "Keep"');
    expect(
      (await play(`${ONLINE}/types-into-a-heading`, 50)).failure?.reason,
    ).toBe('heading: it is not a field');
  });
});
