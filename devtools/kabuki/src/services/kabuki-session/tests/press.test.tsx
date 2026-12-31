import { expect, it, vi } from 'vitest';
import { makePress } from '../real/acting/press.ts';

it('lets go of the button it sank, once it is back up or when it is stopped midway', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const pressing = () => {
    const sinker = { pause: vi.fn(), cancel: vi.fn(), currentTime: 0 };
    const element = document.createElement('button');
    Object.assign(element, { animate: () => sinker });
    const press = makePress();
    press.goesDown({ act: 'Click', phase: 'Presses', element }, 0);
    press.draw(200);
    expect(sinker.currentTime).toBe(1_000);
    return { press, sinker };
  };

  const { press, sinker } = pressing();
  press.goesUp(240);
  press.draw(300);
  expect(sinker.cancel).not.toHaveBeenCalled();
  press.draw(2_000);
  expect(sinker.cancel).toHaveBeenCalledOnce();

  const stopped = pressing();
  stopped.press.lifted();
  expect(stopped.sinker.cancel).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});
