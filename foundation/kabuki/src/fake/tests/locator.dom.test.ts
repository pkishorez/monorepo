import { describe, expect, it } from 'vitest';
import { find, Locator, usable } from '../locator.ts';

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

  it('leaves out what is over the app and not of it, on the whole page', () => {
    document.body.innerHTML =
      '<div data-outside-app><button>Send</button></div><button>Send</button>';
    expect(find(document, Locator.role('button', { name: 'Send' }))).toBe(
      document.querySelectorAll('button')[1],
    );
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

describe('what a Scene may press', () => {
  const send = Locator.role('button', { name: 'Send' });

  it('is never inert, as nobody can press that', () => {
    document.body.innerHTML = '<div inert><button>Send</button></div>';
    expect(usable(document.body, send)).toEqual({
      reason: 'button "Send" is inert',
    });
  });

  it('is the one in front, when an inert one has the same name', () => {
    document.body.innerHTML =
      '<div inert><button>Send</button></div><button>Send</button>';
    expect(usable(document.body, send)).toEqual({
      element: document.querySelectorAll('button')[1],
    });
  });
});
