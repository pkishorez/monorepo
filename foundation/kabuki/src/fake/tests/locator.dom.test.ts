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

  it('leaves out what is kept closed, inert and not visible', () => {
    document.body.innerHTML =
      '<div inert style="visibility: hidden"><button>Send</button></div>';
    expect(
      find(document.body, Locator.role('button', { name: 'Send' })),
    ).toBeUndefined();
  });

  it('finds what is inert behind something open, as it is still seen', () => {
    document.body.innerHTML = '<div inert><button>Send</button></div>';
    expect(
      find(document.body, Locator.role('button', { name: 'Send' })),
    ).toBeDefined();
  });

  it('finds what a stylesheet shows again, with no stylesheet there', () => {
    document.body.innerHTML =
      '<div style="visibility: hidden"><button>Send</button></div>';
    expect(
      find(document.body, Locator.role('button', { name: 'Send' })),
    ).toBeDefined();
  });
});
