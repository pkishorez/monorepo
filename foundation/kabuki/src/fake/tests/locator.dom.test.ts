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
});
