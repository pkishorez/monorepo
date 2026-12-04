// @vitest-environment jsdom
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AppShell,
  Dock,
  Nested,
  NestedGroup,
  NestedItem,
  NestedNote,
  Page,
  useShortcut,
} from '../index.ts';
import type { AppShellEntry } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let sideBySide = true;
window.matchMedia = (query: string) =>
  ({
    matches: query.includes('min-width: 48rem') ? sideBySide : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  sideBySide = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

const draw = (node: ReactNode) => act(() => root.render(node));
const click = (element: Element | null) =>
  act(() => {
    (element as HTMLElement).click();
  });
const press = (key: string, target: EventTarget = document.body) =>
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });
const drawer = () => host.querySelector<HTMLElement>('nav')!.parentElement!;
const link = (href: string) => (
  <a href={href} onClick={(e) => e.preventDefault()} />
);

function entries(nested: {
  readonly chats?: (() => ReactNode) | undefined;
}): ReadonlyArray<AppShellEntry> {
  return [
    {
      id: 'home',
      label: 'Home',
      icon: <svg />,
      link: link('/'),
      nested: () => <Nested title="Computers" />,
    },
    {
      id: 'bot',
      label: 'Bot',
      icon: <svg />,
      link: link('/bot'),
      badge: <span data-badge />,
      nested:
        nested.chats ??
        (() => (
          <Nested title="Chats">
            <NestedItem link={link('/bot/one')} current>
              Fix the bug
            </NestedItem>
            <NestedItem link={link('/bot/two')}>Plan a trip</NestedItem>
          </Nested>
        )),
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <svg />,
      link: link('/settings'),
      end: true,
      nested: () => <Nested title="Settings" />,
    },
  ];
}

const shell = (
  current: string,
  page: ReactNode = <Page title="Bot" />,
  chats?: () => ReactNode,
) => (
  <AppShell aria-label="Connect" entries={entries({ chats })} current={current}>
    {page}
  </AppShell>
);

describe('AppShell', () => {
  it('marks the current entry in the rail and puts the end entries at its foot', () => {
    draw(shell('bot'));
    const rail = host.querySelector('nav[aria-label="Connect"]')!;
    const names = Array.from(rail.querySelectorAll('a')).map((a) =>
      a.getAttribute('aria-label'),
    );
    expect(names).toEqual(['Home', 'Bot', 'Settings']);
    expect(
      rail.querySelector('[aria-current="page"]')?.getAttribute('aria-label'),
    ).toBe('Bot');
    expect(rail.querySelector('[data-badge]')).not.toBeNull();
  });

  it('marks a dimmed entry, still a link', () => {
    draw(
      <AppShell
        aria-label="Connect"
        entries={entries({}).map((entry) =>
          entry.id === 'bot' ? { ...entry, dimmed: true } : entry,
        )}
        current="home"
      >
        <Page title="Home" />
      </AppShell>,
    );
    const bot = host.querySelector('[data-app-shell-entry="bot"]')!;
    expect(bot.hasAttribute('data-dimmed')).toBe(true);
    expect(bot.getAttribute('href')).toBe('/bot');
    expect(
      host
        .querySelector('[data-app-shell-entry="home"]')!
        .hasAttribute('data-dimmed'),
    ).toBe(false);
  });

  it('puts its foot below the end entries', () => {
    draw(
      <AppShell
        aria-label="Connect"
        entries={entries({})}
        foot={<button type="button" aria-label="Accounts" />}
        current="home"
      >
        <Page title="Home" />
      </AppShell>,
    );
    const rail = host.querySelector('nav[aria-label="Connect"]')!;
    const last = Array.from(rail.children).slice(-2);
    expect(last.map((each) => each.getAttribute('aria-label'))).toEqual([
      'Settings',
      'Accounts',
    ]);
  });

  it('draws only the current entry’s nested panel, and calls no other', async () => {
    const chats = vi.fn(() => <Nested title="Chats" />);
    draw(shell('home', <Page title="Home" />, chats));
    expect(chats).not.toHaveBeenCalled();
    expect(host.querySelector('[data-nested] h2')?.textContent).toBe(
      'Computers',
    );
    draw(shell('bot', <Page title="Bot" />, chats));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(chats).toHaveBeenCalled();
    expect(host.querySelectorAll('[data-nested]')).toHaveLength(1);
    expect(host.querySelector('[data-nested] h2')?.textContent).toBe('Chats');
  });

  it('stands side by side from md: no drawer, nothing inert, no dim', () => {
    draw(shell('bot'));
    expect(drawer().getAttribute('role')).toBeNull();
    expect(drawer().hasAttribute('inert')).toBe(false);
    expect(host.querySelector('[data-app-shell-dim]')).toBeNull();
  });

  describe('below md', () => {
    beforeEach(() => {
      sideBySide = false;
    });

    it('starts with the drawer shut and the page live', () => {
      draw(shell('bot'));
      expect(drawer().getAttribute('role')).toBe('dialog');
      expect(drawer().getAttribute('aria-modal')).toBe('false');
      expect(drawer().hasAttribute('inert')).toBe(true);
    });

    it('opens from the page’s sidebar button, holds the page still, and starts on the current row', () => {
      draw(shell('bot'));
      click(host.querySelector('[aria-label="Open sidebar"]'));
      expect(drawer().getAttribute('aria-modal')).toBe('true');
      expect(drawer().hasAttribute('inert')).toBe(false);
      expect(
        host.querySelector('section[data-place="page"]')?.closest('[inert]'),
      ).not.toBeNull();
      expect(document.activeElement?.textContent).toContain('Fix the bug');
    });

    it('stays open when another entry is tapped, and shuts on following a row', () => {
      draw(shell('bot'));
      click(host.querySelector('[aria-label="Open sidebar"]'));
      click(host.querySelector('nav a[aria-label="Home"]'));
      expect(drawer().getAttribute('aria-modal')).toBe('true');
      click(host.querySelector('[data-nested] a[href="/bot/two"]'));
      expect(drawer().getAttribute('aria-modal')).toBe('false');
    });

    it('shuts when a button in the panel is pressed, such as New', () => {
      draw(
        shell('bot', <Page title="Bot" />, () => (
          <Nested title="Chats" end={<button type="button">New chat</button>} />
        )),
      );
      click(host.querySelector('[aria-label="Open sidebar"]'));
      click(host.querySelector('[data-nested] header button'));
      expect(drawer().getAttribute('aria-modal')).toBe('false');
    });

    it('shuts on Esc and on a tap on the page', () => {
      draw(shell('bot'));
      click(host.querySelector('[aria-label="Open sidebar"]'));
      press('Escape');
      expect(drawer().getAttribute('aria-modal')).toBe('false');
      click(host.querySelector('[aria-label="Open sidebar"]'));
      click(host.querySelector('[data-app-shell-dim]'));
      expect(drawer().getAttribute('aria-modal')).toBe('false');
    });
  });
});

describe('Nested', () => {
  it('shows its title at once and the rows’ shape while they load', () => {
    draw(
      shell('bot', <Page title="Bot" />, () => (
        <Nested title="Chats" loading>
          <NestedItem link={link('/bot/one')}>Fix the bug</NestedItem>
        </Nested>
      )),
    );
    const panel = host.querySelector('[data-nested]')!;
    expect(panel.querySelector('h2')?.textContent).toBe('Chats');
    expect(panel.getAttribute('aria-busy')).toBe('true');
    expect(panel.textContent).not.toContain('Fix the bug');
  });

  it('groups rows under a title that links to the group’s own page', () => {
    draw(shell('home', <Page title="Home" />, undefined));
    draw(
      <AppShell
        aria-label="Connect"
        current="home"
        entries={[
          {
            id: 'home',
            label: 'Home',
            icon: <svg />,
            link: link('/'),
            nested: () => (
              <Nested title="Computers">
                <NestedGroup
                  title="MacBook"
                  link={link('/computers/mac')}
                  current
                >
                  <NestedItem
                    link={link('/computers/mac/todos')}
                    start={<span data-dot />}
                    end="2m"
                  >
                    todos
                  </NestedItem>
                </NestedGroup>
                <NestedNote>Add a Computer to see it here.</NestedNote>
              </Nested>
            ),
          },
        ]}
      >
        <Page title="MacBook" />
      </AppShell>,
    );
    const group = host.querySelector('[data-nested] section')!;
    const title = group.querySelector('a[href="/computers/mac"]')!;
    expect(title.getAttribute('aria-current')).toBe('page');
    expect(group.getAttribute('aria-labelledby')).toBe(title.id);
    expect(group.querySelector('[data-dot]')).not.toBeNull();
    expect(group.textContent).toContain('2m');
    expect(host.querySelector('[data-nested] p')?.textContent).toContain(
      'Add a Computer',
    );
  });

  it('moves the keyboard among its links with the arrows', () => {
    draw(shell('bot'));
    const rows = host.querySelectorAll<HTMLElement>('[data-nested] a');
    rows[0]!.focus();
    press('ArrowDown', rows[0]!);
    expect(document.activeElement).toBe(rows[1]);
    press('Home', rows[1]!);
    expect(document.activeElement).toBe(rows[0]);
  });
});

describe('Page', () => {
  it('has one h1 with its title, a subtitle, and its own buttons', () => {
    draw(
      shell(
        'bot',
        <Page
          title="Fix the bug"
          subtitle="MacBook"
          end={<button type="button">More</button>}
        >
          <p>Hello</p>
        </Page>,
      ),
    );
    const page = host.querySelector('section[data-place="page"]')!;
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(page.querySelector('h1')?.textContent).toBe('Fix the bug');
    expect(page.textContent).toContain('MacBook');
    expect(page.textContent).toContain('More');
  });

  it('draws no sidebar button outside a shell', () => {
    draw(<Page title="Alone" />);
    expect(host.querySelector('[aria-label="Open sidebar"]')).toBeNull();
  });
});

describe('Dock and useShortcut', () => {
  function Keyed({ run }: { readonly run: () => void }) {
    useShortcut('n', run);
    return <input aria-label="Field" />;
  }

  it('runs a shortcut, but not while typing', () => {
    const run = vi.fn();
    draw(<Keyed run={run} />);
    press('n');
    expect(run).toHaveBeenCalledTimes(1);
    press('n', host.querySelector('input')!);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('presses its button from its key, and says why it is off', () => {
    const save = vi.fn();
    draw(
      <Page
        title="Edit"
        dock={
          <Dock shortcut="s" reason="Fill in a name first">
            <button type="button" onClick={save}>
              Save
            </button>
          </Dock>
        }
      />,
    );
    press('s');
    expect(save).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain('Fill in a name first');
    expect(
      host.querySelector('button')?.getAttribute('aria-keyshortcuts'),
    ).toBe('s');
  });
});
