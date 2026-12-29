import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  List,
  ListCheck,
  ListDot,
  ListItem,
  ListSection,
  ROW_DATA,
  rowClass,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = (node: ReactNode) => act(() => root.render(node));
const press = (key: string) =>
  act(() => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });

describe('List', () => {
  const rows = (navigable: boolean) => (
    <List navigable={navigable} aria-label="Videos">
      {['one', 'two', 'three'].map((name) => (
        <ListItem key={name}>
          <button type="button" {...ROW_DATA} className={rowClass()}>
            {name}
          </button>
        </ListItem>
      ))}
    </List>
  );
  const button = (name: string) =>
    Array.from(host.querySelectorAll('button')).find(
      (row) => row.textContent === name,
    )!;

  it('moves focus between rows with ↑ and ↓, and to the ends with Home and End', () => {
    draw(rows(true));
    act(() => button('one').focus());
    press('ArrowDown');
    expect(document.activeElement).toBe(button('two'));
    press('ArrowDown');
    press('ArrowDown');
    expect(document.activeElement).toBe(button('three'));
    press('ArrowUp');
    expect(document.activeElement).toBe(button('two'));
    press('Home');
    expect(document.activeElement).toBe(button('one'));
    press('End');
    expect(document.activeElement).toBe(button('three'));
  });

  it('leaves the arrows alone unless navigable', () => {
    draw(rows(false));
    act(() => button('one').focus());
    press('ArrowDown');
    expect(document.activeElement).toBe(button('one'));
  });

  it('names itself, and runs past the gutter with the gutter in --gutter', () => {
    draw(rows(false));
    const list = host.querySelector('ul')!;
    expect(list.getAttribute('aria-label')).toBe('Videos');
    expect(list.className).toContain('-mx-4');
    expect(list.className).toContain('[--gutter:1rem]');
  });
});

describe('rowClass', () => {
  it('sizes a row by its lines with the density rows, 44 to 36px and 56 to 48px', () => {
    expect(rowClass()).toContain('min-h-row');
    expect(rowClass()).not.toContain('min-h-row-2');
    expect(rowClass({ lines: 2 })).toContain('min-h-row-2');
    for (const lines of [1, 2] as const)
      expect(rowClass({ lines })).not.toMatch(/(?<![\w-])min-h-\d/);
  });
});

describe('ListSection and ListDot', () => {
  it('names the section by its title', () => {
    draw(
      <ListSection title="Computers" end={<span>2</span>}>
        <List>
          <ListItem>row</ListItem>
        </List>
      </ListSection>,
    );
    const section = host.querySelector('section')!;
    const title = section.querySelector('h2')!;
    expect(section.getAttribute('aria-labelledby')).toBe(title.id);
    expect(title.textContent).toBe('Computers');
  });

  it('centers a lead on a one-line row, whatever its text is set in', () => {
    expect(rowClass()).toContain('[&_[data-list-lead]]:self-center');
    expect(rowClass({ lines: 2 })).not.toContain('self-center');
    draw(<ListDot tone="ready" line="label" />);
    expect(host.firstElementChild?.hasAttribute('data-list-lead')).toBe(true);
  });
});

describe('ListCheck, ListText, ListTitle and ListCaption', () => {
  it('boxes a checkbox 24px wide at every pointer, so the text after it starts 36px past the gutter', () => {
    draw(
      <ListCheck>
        <input type="checkbox" aria-label="Done" />
      </ListCheck>,
    );
    const box = host.firstElementChild as HTMLElement;
    expect(box.className.split(' ')).toContain('w-6');
    expect(box.className).not.toMatch(/pointer-fine:w-/);
    expect(box.hasAttribute('data-list-lead')).toBe(true);
  });
});

describe('Arrow keys across sections', () => {
  const Section = ({ name }: { readonly name: string }) => (
    <ListSection title={name}>
      <List navigable>
        {['a', 'b'].map((row) => (
          <ListItem key={row}>
            <button type="button" {...ROW_DATA} className={rowClass()}>
              {`${name}-${row}`}
            </button>
          </ListItem>
        ))}
      </List>
    </ListSection>
  );

  it('carries on from one section’s last row into the next’s first, in one screen', () => {
    draw(
      <div data-place="main">
        <Section name="one" />
        <Section name="two" />
      </div>,
    );
    const rows = Array.from(host.querySelectorAll('button'));
    act(() => rows[1]!.focus());
    press('ArrowDown');
    expect(document.activeElement?.textContent).toBe('two-a');
    press('ArrowUp');
    expect(document.activeElement?.textContent).toBe('one-b');
    press('End');
    expect(document.activeElement?.textContent).toBe('two-b');
  });

  it('stays in its own screen: a column’s keys never reach the main area', () => {
    draw(
      <>
        <div data-place="column">
          <Section name="column" />
        </div>
        <div data-place="main">
          <Section name="main" />
        </div>
      </>,
    );
    const rows = Array.from(host.querySelectorAll('button'));
    act(() => rows[1]!.focus());
    press('ArrowDown');
    expect(document.activeElement?.textContent).toBe('column-b');
  });

  it('keeps to its own rows outside a Stack', () => {
    draw(
      <>
        <Section name="one" />
        <Section name="two" />
      </>,
    );
    const rows = Array.from(host.querySelectorAll('button'));
    act(() => rows[1]!.focus());
    press('ArrowDown');
    expect(document.activeElement?.textContent).toBe('one-b');
  });
});
