import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { THEMES, THEME_DEFINITIONS } from '../../../foundations/index.ts';
import type { Theme } from '../../../foundations/index.ts';
import { ThemePicker } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia ??= (query: string) =>
  ({
    matches: /pointer: coarse|max-width/.test(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};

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

const trigger = () =>
  document.querySelector<HTMLElement>('button[aria-haspopup]')!;
const choices = () => [
  ...document.querySelectorAll<HTMLButtonElement>('button[aria-pressed]'),
];

describe('ThemePicker', () => {
  it('offers every theme, each with a window in its own colors, the shown one pressed', () => {
    act(() =>
      root.render(<ThemePicker value="dark" onValueChange={() => {}} />),
    );
    act(() => trigger().click());
    expect(choices().map((choice) => choice.textContent)).toEqual(
      THEMES.map((theme) => {
        const { scheme } = THEME_DEFINITIONS.find(
          (entry) => entry.name === theme,
        )!;
        return `${theme[0]!.toUpperCase()}${theme.slice(1)}${scheme === 'dark' ? 'Dark' : 'Light'}`;
      }),
    );
    const pressed = choices().filter(
      (choice) => choice.getAttribute('aria-pressed') === 'true',
    );
    expect(pressed.map((choice) => choice.textContent)).toEqual(['DarkDark']);
    expect(
      choices()[0]!.querySelector<HTMLElement>('[aria-hidden]')!.style
        .background,
    ).not.toBe('');
  });

  it('offers only the themes given, passes the pick on, and shuts', () => {
    const picked: Theme[] = [];
    act(() =>
      root.render(
        <ThemePicker
          value="light"
          themes={['light', 'paper']}
          onValueChange={(theme) => picked.push(theme)}
        />,
      ),
    );
    act(() => trigger().click());
    expect(choices()).toHaveLength(2);
    act(() => choices()[1]!.click());
    expect(picked).toEqual(['paper']);
    expect(trigger().hasAttribute('data-open')).toBe(false);
  });
});

it('can show the current name without changing the accessible scope', () => {
  act(() =>
    root.render(
      <ThemePicker
        label="Playground theme"
        showName
        value="forest"
        onValueChange={() => {}}
      />,
    ),
  );
  expect(trigger().textContent).toContain('Forest');
  expect(trigger().getAttribute('aria-label')).toBe('Playground theme');
});
