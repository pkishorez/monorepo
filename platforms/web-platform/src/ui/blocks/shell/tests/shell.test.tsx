// @vitest-environment jsdom
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { HouseIcon } from 'lucide-react';
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Sidebar, SidebarPanel } from '../../sidebar/index.ts';
import { Stack, StackAside, StackScreen } from '../../stack/index.ts';
import {
  Shell,
  ShellAccount,
  ShellHeader,
  ShellLink,
  ShellSection,
  useShell,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * The Shell draws the App's sidebar from WIDE, and turns it into the rail
 * while any column is on screen: a column screen, a StackAside, or a
 * SidebarPanel standing as a column. The columns register themselves;
 * one in a layer the stack doesn't draw doesn't count.
 */

let wide = true;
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
  wide = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const nav = (
  <>
    <ShellHeader>Connect</ShellHeader>
    <ShellLink href="/" icon={<HouseIcon />} current>
      Overview
    </ShellLink>
    <ShellSection title="Plugins">
      <ShellLink href="/plugins/todos" icon={<HouseIcon />}>
        Todos
      </ShellLink>
    </ShellSection>
    <ShellAccount href="/settings" initial="A" name="Ada" />
  </>
);

const draw = (children: ReactNode) =>
  act(() =>
    root.render(
      <Shell aria-label="Connect" nav={nav}>
        {children}
      </Shell>,
    ),
  );

const navOf = () =>
  host.querySelector<HTMLElement>('nav[aria-label="Connect"]')!;

describe('Shell', () => {
  it('draws its nav first, then the app, with the current link marked', () => {
    draw(<p>app</p>);
    expect(navOf().nextElementSibling?.textContent).toBe('app');
    const current = navOf().querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe('Overview');
    expect(navOf().hasAttribute('data-rail')).toBe(false);
    expect(current?.hasAttribute('title')).toBe(false);
  });

  it('spaces a section after a link itself: 20px, and a hairline in the rail; 4px right under the header', () => {
    draw(<p>app</p>);
    const header = navOf().querySelector('[data-shell-header]');
    expect(header?.textContent).toBe('Connect');
    const section = navOf().querySelector('section')!;
    // After Overview, not the header: the 20px gap, and a hairline in the rail.
    expect(section.previousElementSibling?.textContent).toBe('Overview');
    expect(section.className).toContain('mt-5');
    expect(section.className).not.toContain('first-of-type');
    for (const name of [
      '[[data-shell-header]+&]:mt-1',
      'group-data-[rail]/shell:border-t-(length:--hairline)',
      'group-data-[rail]/shell:[[data-shell-header]+&]:border-t-0',
    ])
      expect(section.className).toContain(name);
  });

  it('washes its links faintly, with no change of text on hover, a step more while current', () => {
    draw(<p>app</p>);
    const link = navOf().querySelector('a')!.className;
    expect(link).toContain('hover:bg-foreground/5');
    expect(link).toContain('aria-[current=page]:bg-foreground/8');
    expect(link).not.toMatch(/hover:text-|bg-accent/);
    expect(link).toContain('h-item');
  });

  it('is the rail while a column screen is on screen, and titles its links', () => {
    draw(
      <Stack screen="list" onBack={() => {}}>
        <StackScreen column title="Videos" />
      </Stack>,
    );
    expect(navOf().hasAttribute('data-rail')).toBe(true);
    expect(navOf().querySelector('a')?.getAttribute('title')).toBe('Overview');
    draw(
      <Stack screen="home" onBack={() => {}}>
        <StackScreen title="Overview" />
      </Stack>,
    );
    expect(navOf().hasAttribute('data-rail')).toBe(false);
  });

  it('is the rail while a StackAside stands', () => {
    draw(
      <Stack screen="todos" onBack={() => {}}>
        <StackScreen
          title="Groceries"
          aside={
            <StackAside title="Todos" aria-label="Lists">
              lists
            </StackAside>
          }
        />
      </Stack>,
    );
    expect(navOf().hasAttribute('data-rail')).toBe(true);
  });

  it('is the rail while a SidebarPanel is a column, and not for one in a layer not drawn', () => {
    const bot = (
      <Sidebar breakpoint="lg">
        <SidebarPanel aria-label="Chats">chats</SidebarPanel>
      </Sidebar>
    );
    draw(
      <GestureProvider>
        <GestureZone>{bot}</GestureZone>
      </GestureProvider>,
    );
    expect(navOf().hasAttribute('data-rail')).toBe(true);
    draw(
      <Stack screen="settings" below={bot} onBack={() => {}}>
        <StackScreen title="Settings" />
      </Stack>,
    );
    expect(navOf().hasAttribute('data-rail')).toBe(false);
  });

  it('says its nav is drawn from WIDE only, and only inside it', () => {
    const seen: Array<boolean> = [];
    function Probe() {
      seen.push(useShell().nav);
      return null;
    }
    draw(<Probe />);
    expect(seen.at(-1)).toBe(true);
    act(() => root.render(<Probe />));
    expect(seen.at(-1)).toBe(false);
    wide = false;
    act(() => root.unmount());
    root = createRoot(host);
    draw(<Probe />);
    expect(seen.at(-1)).toBe(false);
  });
});
