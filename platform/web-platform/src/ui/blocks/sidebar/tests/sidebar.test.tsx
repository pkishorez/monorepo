import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { MotionGlobalConfig } from 'motion/react';
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../../components/button/index.ts';
import { onHaptic } from '../../../foundations/index.ts';
import {
  Sidebar,
  SidebarClose,
  SidebarContent,
  SidebarDrawer,
  SidebarGroup,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '../index.ts';
import type { SidebarProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let wide = false;
window.matchMedia = (query: string) =>
  ({
    matches: query.includes('min-width') ? wide : false,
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
  wide = false;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

const render = (node: ReactNode) =>
  act(() =>
    root.render(
      <GestureProvider>
        <GestureZone>{node}</GestureZone>
      </GestureProvider>,
    ),
  );

const panel = () =>
  document.querySelector<HTMLElement>('[data-testid="panel"]')!;
const byLabel = (label: string) =>
  document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
const click = (element: Element) => act(() => (element as HTMLElement).click());

function Chats(props: Partial<SidebarProps>) {
  return (
    <Sidebar {...props}>
      <SidebarTrigger aria-label="Chats">=</SidebarTrigger>
      <SidebarPanel aria-label="Chats panel" data-testid="panel">
        <SidebarClose aria-label="Close" data-autofocus>
          x
        </SidebarClose>
        <SidebarSection title="ada-macbook" path="ada-macbook/bot/default">
          <SidebarGroup>
            <SidebarLink href="#one" current>
              One
            </SidebarLink>
            <SidebarLink href="#two">Two</SidebarLink>
          </SidebarGroup>
        </SidebarSection>
      </SidebarPanel>
    </Sidebar>
  );
}

describe('Sidebar on a phone', () => {
  it('opens with one light haptic, also from a Button, which alone is firm', () => {
    const felt = vi.fn();
    const stop = onHaptic(felt);
    render(
      <Sidebar>
        <SidebarTrigger aria-label="Chats" render={<Button />} />
        <SidebarPanel aria-label="Chats panel" />
      </Sidebar>,
    );
    const trigger = byLabel('Chats');
    act(() => {
      trigger.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, button: 0 }),
      );
    });
    click(trigger);
    stop();
    expect(felt.mock.calls.flat()).toEqual(['light']);
  });

  it('gives one light haptic to a followed link, though it shuts the drawer too, and to a tap on the dim', () => {
    const felt = vi.fn();
    const now = vi.spyOn(performance, 'now');
    let clock = 1e6;
    now.mockImplementation(() => clock);
    render(<Chats />);
    const stop = onHaptic(felt);
    const taps = [
      () => click(byLabel('Chats')),
      () => click(host.querySelector<HTMLElement>('a[href="#two"]')!),
      () => click(byLabel('Chats')),
      () => click(host.querySelector('[aria-hidden="true"]')!),
    ];
    for (const tap of taps) {
      felt.mockClear();
      clock += 1000;
      tap();
      expect(felt.mock.calls.flat()).toEqual(['light']);
    }
    stop();
    now.mockRestore();
  });

  it('draws its trigger and close as a Button through `render`, still opening, shutting and giving the keyboard back', () => {
    render(
      <Sidebar>
        <SidebarTrigger
          aria-label="Chats"
          render={<Button variant="ghost" size="icon" />}
        >
          =
        </SidebarTrigger>
        <SidebarPanel aria-label="Chats panel" data-testid="panel">
          <SidebarHeader
            end={
              <SidebarClose
                aria-label="Close"
                data-autofocus
                render={<Button variant="ghost" size="icon" />}
              >
                x
              </SidebarClose>
            }
          >
            Chats
          </SidebarHeader>
        </SidebarPanel>
      </Sidebar>,
    );
    const trigger = byLabel('Chats');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger.className).toContain('size-control');
    expect(trigger.className).toContain('md:hidden');
    expect(trigger.getAttribute('aria-controls')).toBe(panel().id);
    trigger.focus();
    click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(byLabel('Close').className).toContain('size-control');
    click(byLabel('Close'));
    expect(panel().hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });

  it('heads a panel as tall as a screen’s bar, its title on the gutter in text-bar', () => {
    render(
      <Sidebar>
        <SidebarPanel aria-label="Chats panel" data-testid="panel">
          <SidebarHeader>Chats</SidebarHeader>
        </SidebarPanel>
      </Sidebar>,
    );
    const title = panel().querySelector('h2')!;
    expect(title.textContent).toBe('Chats');
    expect(title.className).toContain('text-bar');
    expect(title.parentElement?.className).toContain('h-13');
    expect(title.parentElement?.className).toContain(
      'pt-[max(0.5rem,var(--safe-top))]',
    );
  });

  it('is an inert drawer while shut, and the trigger opens it as a modal dialog', () => {
    render(<Chats />);
    expect(panel().getAttribute('role')).toBe('dialog');
    expect(panel().hasAttribute('inert')).toBe(true);
    const trigger = byLabel('Chats');
    expect(trigger.getAttribute('aria-controls')).toBe(panel().id);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    click(trigger);
    expect(panel().hasAttribute('inert')).toBe(false);
    expect(panel().getAttribute('aria-modal')).toBe('true');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('takes the keyboard and holds the page still while open, and gives both back on Esc', () => {
    render(<Chats />);
    const trigger = byLabel('Chats');
    trigger.focus();
    click(trigger);
    expect(document.activeElement).toBe(byLabel('Close'));
    expect(document.documentElement.style.overflow).toBe('hidden');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(panel().hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(trigger);
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('shuts on its close button and on a link followed inside it', () => {
    render(<Chats />);
    click(byLabel('Chats'));
    click(byLabel('Close'));
    expect(panel().hasAttribute('inert')).toBe(true);
    click(byLabel('Chats'));
    click(document.querySelector('a[href="#two"]')!);
    expect(panel().hasAttribute('inert')).toBe(true);
  });

  it('shuts on a link a router follows itself', () => {
    render(
      <Sidebar defaultOpen>
        <SidebarPanel aria-label="Menu" data-testid="panel">
          <a href="/one" onClick={(event) => event.preventDefault()}>
            One
          </a>
        </SidebarPanel>
      </Sidebar>,
    );
    click(document.querySelector('a[href="/one"]')!);
    expect(panel().hasAttribute('inert')).toBe(true);
  });

  it('keeps open on a link with closeOnLink off', () => {
    render(
      <Sidebar defaultOpen>
        <SidebarPanel aria-label="Menu" data-testid="panel" closeOnLink={false}>
          <a href="#one">One</a>
        </SidebarPanel>
      </Sidebar>,
    );
    click(document.querySelector('a[href="#one"]')!);
    expect(panel().hasAttribute('inert')).toBe(false);
  });

  it('follows `open` when the app holds it, and asks through onOpenChange', () => {
    const onOpenChange = vi.fn();
    function Held() {
      const [open, setOpen] = useState(false);
      return (
        <Chats
          open={open}
          onOpenChange={(next) => {
            onOpenChange(next);
            setOpen(next);
          }}
        />
      );
    }
    render(<Held />);
    click(byLabel('Chats'));
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(panel().getAttribute('aria-modal')).toBe('true');
    click(byLabel('Close'));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('puts a drawer into the element its container names', () => {
    const elsewhere = document.createElement('div');
    document.body.append(elsewhere);
    render(
      <Sidebar>
        <SidebarDrawer
          aria-label="Menu"
          data-testid="panel"
          container={() => elsewhere}
        >
          inside
        </SidebarDrawer>
      </Sidebar>,
    );
    expect(elsewhere.contains(panel())).toBe(true);
    elsewhere.remove();
  });
});

describe('Sidebar on a wide screen', () => {
  it('is a column: no dialog, never inert, and no trigger to open it', () => {
    wide = true;
    render(<Chats />);
    expect(panel().hasAttribute('role')).toBe(false);
    expect(panel().hasAttribute('inert')).toBe(false);
    expect(byLabel('Chats').className).toContain('md:hidden');
  });

  it('switches at `lg` when it says so', () => {
    render(<Chats breakpoint="lg" />);
    expect(byLabel('Chats').className).toContain('lg:hidden');
    expect(panel().className).toContain('lg:static');
  });

  it('moves the keyboard among its links with ↑ and ↓, Home and End', () => {
    wide = true;
    render(<Chats />);
    const link = (name: string) =>
      Array.from(panel().querySelectorAll('a')).find(
        (each) => each.textContent === name,
      )!;
    const press = (key: string) =>
      act(() => {
        document.activeElement?.dispatchEvent(
          new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    act(() => link('One').focus());
    press('ArrowDown');
    expect(document.activeElement).toBe(link('Two'));
    press('ArrowDown');
    expect(document.activeElement).toBe(link('Two'));
    press('Home');
    expect(document.activeElement).toBe(link('One'));
    press('End');
    expect(document.activeElement).toBe(link('Two'));
  });
});

describe('The rail', () => {
  it('marks the current link and labels each section by its heading', () => {
    render(<Chats />);
    const current = document.querySelector('a[href="#one"]')!;
    expect(current.getAttribute('aria-current')).toBe('page');
    expect(
      document.querySelector('a[href="#two"]')!.hasAttribute('aria-current'),
    ).toBe(false);
    const section = document.querySelector('section')!;
    const heading = document.getElementById(
      section.getAttribute('aria-labelledby')!,
    )!;
    expect(heading.textContent).toBe('ada-macbookada-macbook/bot/default');
  });

  it('draws as the element `render` gives, with its own classes and the link’s', () => {
    render(
      <SidebarSection title="Docs">
        <SidebarLink render={<button type="button" />} className="mine">
          A button
        </SidebarLink>
      </SidebarSection>,
    );
    const drawn = document.querySelector('button')!;
    expect(drawn.textContent).toBe('A button');
    expect(drawn.className).toContain('mine');
    expect(drawn.className).toContain('min-h-item');
  });

  it('places the bar in place the first time, and slides it after', () => {
    const top = vi
      .spyOn(HTMLElement.prototype, 'offsetTop', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute('href') === '#two' ? 32 : 0;
      });
    const height = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockReturnValue(32);
    function Moving({ at }: { readonly at: string }) {
      return (
        <SidebarSection title="Docs">
          <SidebarLink href="#one" current={at === '#one'}>
            One
          </SidebarLink>
          <SidebarLink href="#two" current={at === '#two'}>
            Two
          </SidebarLink>
        </SidebarSection>
      );
    }
    render(<Moving at="#one" />);
    const bar = document.querySelector<HTMLElement>('ul > span')!;
    expect(bar.style.opacity).toBe('1');
    expect(bar.style.transition).toBe('none');
    expect(bar.style.transform).toBe('translateY(6px)');
    expect(bar.style.height).toBe('20px');
    render(<Moving at="#two" />);
    expect(bar.style.transform).toBe('translateY(38px)');
    expect(bar.style.transition).toContain('250ms');
    render(<Moving at="none" />);
    expect(bar.style.opacity).toBe('0');
    top.mockRestore();
    height.mockRestore();
  });
});

function Moving(props: Partial<SidebarProps>) {
  return (
    <Sidebar effect="stage" {...props}>
      <SidebarPanel aria-label="Menu" data-testid="panel">
        <SidebarClose aria-label="Close">x</SidebarClose>
      </SidebarPanel>
      <SidebarContent data-testid="page">
        <SidebarTrigger aria-label="Open menu">=</SidebarTrigger>
      </SidebarContent>
    </Sidebar>
  );
}

const page = () => document.querySelector<HTMLElement>('[data-testid="page"]')!;
const pageDim = () =>
  page().querySelector<HTMLElement>('[aria-hidden="true"]')!;

describe('Sidebar effects', () => {
  it('moves the page off a drawer under it, holding the page inert, and a tap on the page shuts it', async () => {
    render(<Moving />);
    expect(page().style.transform).toBe('none');
    expect(panel().className).toContain('z-auto!');
    click(byLabel('Open menu'));
    await act(() => new Promise((done) => setTimeout(done, 50)));
    expect(page().style.transform).toContain('translateX(');
    expect(page().firstElementChild!.hasAttribute('inert')).toBe(true);
    click(pageDim());
    expect(page().firstElementChild!.hasAttribute('inert')).toBe(false);
  });

  it('keeps the page still and the dim behind the drawer under `overlay`', () => {
    render(<Moving effect="overlay" />);
    click(byLabel('Open menu'));
    expect(page().style.transform).toBe('none');
    expect(pageDim()).toBeNull();
    expect(panel().className).not.toContain('z-auto!');
  });

  it('is a plain page beside a column from the breakpoint up', () => {
    wide = true;
    render(<Moving effect="stage" />);
    expect(page().style.transform).toBe('');
    expect(page().firstElementChild!.hasAttribute('inert')).toBe(false);
    expect(page().className).toContain('md:transform-none!');
  });

  it('stays a drawer at every width with `breakpoint="none"`', () => {
    wide = true;
    render(<Moving breakpoint="none" />);
    expect(panel().getAttribute('role')).toBe('dialog');
    expect(byLabel('Open menu').className).not.toContain('hidden');
  });
});
