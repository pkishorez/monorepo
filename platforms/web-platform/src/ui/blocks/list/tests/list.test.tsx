// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  List,
  ListCaption,
  ListCheck,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '../index.ts';
import type { ListDivider } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Rows: the hairline above each starts where its text does, by what
 * leads it; a navigable list moves the keyboard between its rows; a dot
 * sits in a box as tall as the line beside it.
 */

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

describe('ListItem', () => {
  it('insets its hairline by what leads the text', () => {
    const insets: Record<ListDivider, string> = {
      text: 'before:left-(--gutter)',
      dot: 'before:left-[calc(var(--gutter)+20px)]',
      check: 'before:left-[calc(var(--gutter)+32px)]',
      glyph: 'before:left-[calc(var(--gutter)+48px)]',
      media: 'before:left-[calc(var(--gutter)+108px)]',
      none: 'before:hidden',
    };
    for (const [divider, inset] of Object.entries(insets)) {
      draw(
        <List>
          <ListItem divider={divider as ListDivider}>row</ListItem>
        </List>,
      );
      const item = host.querySelector('li')!;
      expect(item.className.split(' ')).toContain(inset);
      expect(item.className).toContain('first:before:hidden');
    }
  });

  it('is inset to the text by default', () => {
    draw(
      <List>
        <ListItem>row</ListItem>
      </List>,
    );
    expect(host.querySelector('li')?.className).toContain(
      'before:left-(--gutter)',
    );
  });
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

  it('pads a row so a title, and a caption under it, fill it exactly', () => {
    // One line: 24px (16px text) + 2 × 10px = 44; 20px (14px) + 2 × 8px = 36.
    expect(rowClass()).toContain('py-2.5');
    expect(rowClass()).toContain('pointer-fine:py-2');
    // Two: 24 + 18 + 2 × 7 = 56; 20 + 18 + 2 × 5 = 48.
    expect(rowClass({ lines: 2 })).toContain('py-1.75');
    expect(rowClass({ lines: 2 })).toContain('pointer-fine:py-1.25');
  });

  it('washes a row faintly, a step more while current, with no change of text color', () => {
    const drawn = rowClass();
    expect(drawn).toContain('hover:bg-foreground/5');
    expect(drawn).toContain('aria-[current=page]:bg-foreground/8');
    expect(drawn).not.toMatch(/bg-accent|hover:text-/);
    expect(rowClass({ press: false })).not.toContain('hover:bg-foreground/5');
  });

  it('runs edge to edge on a phone, and insets its wash from WIDE with the text kept on the gutter', () => {
    const drawn = rowClass();
    expect(drawn).toContain('px-(--gutter)');
    for (const name of [
      'lg:mx-2',
      'lg:rounded-md',
      'lg:px-[calc(var(--gutter)-0.5rem)]',
    ])
      expect(drawn).toContain(name);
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

  it('boxes a dot as tall as the line beside it', () => {
    draw(
      <>
        <ListDot tone="failed" />
        <ListDot tone="ready" line="caption" />
        <ListDot tone="busy" line="body" />
      </>,
    );
    const boxes = Array.from(host.children) as Array<HTMLElement>;
    expect(
      boxes.map((box) =>
        box.className.split(' ').find((name) => name.startsWith('h-')),
      ),
    ).toEqual(['h-lh', 'h-[18px]', 'h-6']);
    expect(boxes[0]?.className).toContain('self-start');
    // The default is a ListTitle's line: as tall as one line of control text.
    expect(boxes[0]?.className).toContain('text-control');
  });

  it('centers a lead on a one-line row, whatever its text is set in', () => {
    expect(rowClass()).toContain('[&>[data-list-lead]]:self-center');
    expect(rowClass({ lines: 2 })).not.toContain('self-center');
    draw(<ListDot tone="ready" line="label" />);
    expect(host.firstElementChild?.hasAttribute('data-list-lead')).toBe(true);
  });
});

describe('A section’s first row', () => {
  it('has no hairline over it, under the section’s header, whatever its divider', () => {
    for (const divider of ['none', 'text'] as const) {
      draw(
        <ListSection title="Ada-MacBook">
          <List>
            <ListItem divider={divider}>first</ListItem>
            <ListItem divider={divider}>second</ListItem>
          </List>
        </ListSection>,
      );
      const [first, second] = Array.from(host.querySelectorAll('li'));
      expect(first?.className).toContain('first:before:hidden');
      expect(host.querySelector('section')?.className).not.toMatch(/border/);
      expect(host.querySelector('section > div')?.className ?? '').not.toMatch(
        /border/,
      );
      if (divider === 'none')
        expect(second?.className).toContain('before:hidden');
    }
  });
});

describe('ListCheck, ListText, ListTitle and ListCaption', () => {
  it('boxes a checkbox 20px wide at every pointer, so the text after it starts 32px past the gutter', () => {
    draw(
      <ListCheck>
        <input type="checkbox" aria-label="Done" />
      </ListCheck>,
    );
    const box = host.firstElementChild as HTMLElement;
    expect(box.className.split(' ')).toContain('w-5');
    expect(box.className).not.toMatch(/pointer-fine:w-/);
    expect(box.hasAttribute('data-list-lead')).toBe(true);
  });

  it('sets a title in control text, heavier, and a caption under it in fixed-width numbers, both in the sans', () => {
    draw(
      <ListText>
        <ListTitle>Ada-MacBook</ListTitle>
        <ListCaption>Seen 3 minutes ago</ListCaption>
      </ListText>,
    );
    const [title, caption] = Array.from(
      host.firstElementChild!.children,
    ) as Array<HTMLElement>;
    for (const name of ['text-control', 'font-medium', 'truncate'])
      expect(title?.className.split(' ')).toContain(name);
    for (const name of [
      'text-caption',
      'text-muted-foreground',
      'tabular-nums',
    ])
      expect(caption?.className.split(' ')).toContain(name);
    expect(host.innerHTML).not.toContain('font-mono');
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
