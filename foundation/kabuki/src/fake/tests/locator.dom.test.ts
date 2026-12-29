import { describe, expect, it } from 'vitest';
import { find, Locator } from '../locator.ts';

describe('a role found by its name', () => {
  it('goes by what a screen reader says, without what is hidden from it', () => {
    document.body.innerHTML =
      '<button role="tab">Sched<b>uled</b><span aria-hidden="true">Scheduled</span></button>';
    expect(
      find(document.body, Locator.role('tab', { name: 'Scheduled' })),
    ).toBe(document.querySelector('button'));
  });

  it('leaves out what is kept but not visible, as nobody can see it', () => {
    document.body.innerHTML =
      '<div style="visibility: hidden"><button>Send</button></div>';
    const send = Locator.role('button', { name: 'Send' });
    expect(find(document.body, send)).toBeUndefined();
    document.querySelector('div')!.removeAttribute('style');
    expect(find(document.body, send)).toBeDefined();
  });
});
