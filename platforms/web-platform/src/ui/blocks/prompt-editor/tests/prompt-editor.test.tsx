// @vitest-environment jsdom
import { redo, undo } from '@codemirror/commands';
import { EditorView } from '@codemirror/view';
import { act, createRef } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PromptAttach, PromptEditor } from '../index.ts';
import type { PromptEditorHandle, PromptTrigger } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * The plain textarea stands in until CodeMirror is here, and hands over
 * what was typed; Enter sends the form under a mouse and starts a line
 * on touch; the form's data holds the text; a trigger opens its picker
 * and what is picked goes in as one chip; files are handed on.
 */

let coarse = false;
window.matchMedia = (query: string) =>
  ({
    matches: coarse && query.includes('coarse'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;

// jsdom measures nothing; CodeMirror and the picker only need it not to throw.
const NO_RECT = {
  x: 0,
  y: 0,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
};
Range.prototype.getClientRects = () =>
  Object.assign([], { item: () => null }) as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => NO_RECT as DOMRect;
Element.prototype.getAnimations ??= () => [];

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  coarse = false;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = (node: ReactNode) => act(() => root.render(node));

/** Waits for CodeMirror to take over from the textarea. */
const loaded = () =>
  vi.waitFor(
    async () => {
      await act(async () => {});
      expect(host.querySelector('.cm-editor')).not.toBeNull();
    },
    { timeout: 5000 },
  );

const view = () => EditorView.findFromDOM(host.querySelector('.cm-editor')!)!;

/** Types `text` at the caret, as a person does. */
const type = (text: string) =>
  act(() => {
    const { from, to } = view().state.selection.main;
    view().dispatch({
      changes: { from, to, insert: text },
      selection: { anchor: from + text.length },
      userEvent: 'input.type',
    });
  });

const press = (key: string, init: KeyboardEventInit = {}) =>
  act(() => {
    view().contentDOM.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    );
  });

const text = () => view().state.doc.toString();

describe('PromptEditor', () => {
  // First in the file: CodeMirror is fetched once, for every editor after.
  it('hands what was typed in the stand-in over to CodeMirror', async () => {
    draw(<PromptEditor label="Prompt" />);
    const field = host.querySelector('textarea')!;
    field.value = 'Hello there';
    field.setSelectionRange(5, 5);
    act(() => field.focus());
    await loaded();
    expect(host.querySelector('textarea')).toBeNull();
    expect(text()).toBe('Hello there');
    expect(view().state.selection.main.head).toBe(5);
    expect(view().hasFocus).toBe(true);
    expect(view().contentDOM.getAttribute('aria-label')).toBe('Prompt');
  });

  it('sends the form on Enter under a mouse, its text under its name', async () => {
    const sent: Array<string> = [];
    draw(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          sent.push(String(new FormData(event.currentTarget).get('prompt')));
        }}
      >
        <PromptEditor label="Prompt" defaultValue="Fix it" />
      </form>,
    );
    await loaded();
    press('Enter', { shiftKey: true });
    expect(text()).toBe('Fix it\n');
    expect(sent).toEqual([]);
    press('Enter');
    expect(sent).toEqual(['Fix it\n']);
    press('Enter', { metaKey: true });
    expect(sent).toHaveLength(2);
  });

  it('starts a line on Enter on touch, and still sends on Cmd+Enter', async () => {
    coarse = true;
    const send = vi.fn((event: SubmitEvent) => event.preventDefault());
    draw(
      <form onSubmit={(event) => send(event.nativeEvent as SubmitEvent)}>
        <PromptEditor label="Prompt" defaultValue="a" />
      </form>,
    );
    await loaded();
    press('Enter');
    expect(text()).toBe('a\n');
    expect(send).not.toHaveBeenCalled();
    press('Enter', { ctrlKey: true });
    expect(send).toHaveBeenCalledOnce();
  });

  it('takes focus when drawn under a mouse, and never on touch', async () => {
    draw(<PromptEditor label="Prompt" autoFocus />);
    await loaded();
    expect(view().hasFocus).toBe(true);
    act(() => root.unmount());
    root = createRoot(host);
    coarse = true;
    draw(<PromptEditor label="Prompt" autoFocus />);
    expect(host.querySelector('textarea')).toBeNull();
    await loaded();
    expect(view().hasFocus).toBe(false);
  });

  it('empties on clear and on the form’s reset', async () => {
    const editor = createRef<PromptEditorHandle>();
    draw(
      <form>
        <PromptEditor ref={editor} label="Prompt" defaultValue="Draft" />
      </form>,
    );
    await loaded();
    expect(editor.current!.text()).toBe('Draft');
    act(() => editor.current!.clear());
    expect(text()).toBe('');
    type('Again');
    act(() => host.querySelector('form')!.reset());
    expect(text()).toBe('');
  });
});

describe('triggers', () => {
  const skills: PromptTrigger = {
    char: '/',
    kind: 'skill',
    label: 'Skills',
    items: [
      { value: 'review', label: 'review', description: 'Review the change' },
      { value: 'test', label: 'test', description: 'Write a test' },
    ],
  };
  const TRIGGERS = [skills];

  const options = () =>
    [...document.querySelectorAll('[role="option"]')].map(
      (option) => option.textContent,
    );

  it('opens at a trigger, narrows as typed, and puts the pick in as one chip', async () => {
    const editor = createRef<PromptEditorHandle>();
    draw(<PromptEditor ref={editor} label="Prompt" triggers={TRIGGERS} />);
    await loaded();
    act(() => view().focus());
    type('Please /');
    expect(options()).toEqual([
      '/reviewReview the change',
      '/testWrite a test',
    ]);
    type('te');
    expect(options()).toEqual(['/testWrite a test']);
    press('Enter');
    expect(text()).toBe('Please /test ');
    expect(editor.current!.chips()).toEqual([
      { kind: 'skill', value: 'test', label: '/test', text: '/test' },
    ]);
    expect(host.querySelector('.cm-content')!.textContent).toContain('/test');
    // Backspace past the space takes the chip whole.
    press('Backspace');
    press('Backspace');
    expect(text()).toBe('Please ');
    expect(editor.current!.chips()).toEqual([]);
  });

  it('brings a pick back as a chip when an undo of it is redone', async () => {
    const editor = createRef<PromptEditorHandle>();
    draw(<PromptEditor ref={editor} label="Prompt" triggers={TRIGGERS} />);
    await loaded();
    act(() => view().focus());
    type('/te');
    press('Enter');
    act(() => undo(view()));
    expect(text()).toBe('/te');
    expect(editor.current!.chips()).toEqual([]);
    act(() => redo(view()));
    expect(text()).toBe('/test ');
    expect(editor.current!.chips().map((chip) => chip.value)).toEqual(['test']);
  });

  it('opens nowhere but at the start of a word', async () => {
    draw(<PromptEditor label="Prompt" triggers={TRIGGERS} />);
    await loaded();
    act(() => view().focus());
    type('a/');
    expect(options()).toEqual([]);
  });

  it('drops the chips its owner says no to, with their text', async () => {
    const editor = createRef<PromptEditorHandle>();
    draw(<PromptEditor ref={editor} label="Prompt" triggers={TRIGGERS} />);
    await loaded();
    act(() => view().focus());
    type('/');
    press('Enter');
    type('then ');
    type('/t');
    press('Enter');
    expect(text()).toBe('/review then /test ');
    act(() => editor.current!.dropChips((chip) => chip.value !== 'review'));
    expect(text()).toBe('then /test ');
    expect(editor.current!.chips().map((chip) => chip.value)).toEqual(['test']);
  });

  it('keeps the same words typed as plain text', async () => {
    const editor = createRef<PromptEditorHandle>();
    draw(<PromptEditor ref={editor} label="Prompt" triggers={TRIGGERS} />);
    await loaded();
    act(() => view().focus());
    type('/review');
    press('Escape');
    type(' ');
    expect(editor.current!.chips()).toEqual([]);
  });
});

describe('the picker over the composer', () => {
  const skills: PromptTrigger = {
    char: '/',
    kind: 'skill',
    label: 'Skills',
    items: [
      { value: 'deploy', label: 'deploy', group: 'Project' },
      { value: 'review', label: 'review', group: 'Personal' },
      { value: 'rescue', label: 'codex:rescue', group: 'codex' },
      { value: 'init', label: 'init', group: 'System' },
    ],
  };
  const TRIGGERS = [skills];

  const flush = () => act(async () => {});
  const options = () =>
    [...document.querySelectorAll('[role="option"]')].map(
      (option) => option.textContent,
    );
  const groups = () =>
    [...document.querySelectorAll('[role="group"]')].map(
      (group) => group.firstElementChild?.textContent,
    );
  const button = (label: string) =>
    document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  const tap = (label: string) =>
    act(() => {
      const target = button(label)!;
      const down = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(down);
      expect(down.defaultPrevented).toBe(true);
      target.click();
    });
  const caretAt = (at: number) =>
    act(() => view().dispatch({ selection: { anchor: at } }));

  const drawn = async (sent: Array<string> = []) => {
    draw(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          sent.push(String(new FormData(event.currentTarget).get('prompt')));
        }}
      >
        <div data-composer-box="">
          <PromptEditor label="Prompt" triggers={TRIGGERS} />
        </div>
      </form>,
    );
    await loaded();
    act(() => view().focus());
  };

  it('lists the items under their groups, in the order they come', async () => {
    await drawn();
    type('/');
    await flush();
    expect(groups()).toEqual(['Project', 'Personal', 'codex', 'System']);
    expect(options()).toEqual(['/deploy', '/review', '/codex:rescue', '/init']);
    type('re');
    await flush();
    expect(groups()).toEqual(['Personal', 'codex']);
  });

  it('minimizes to a bar that counts what matches, and opens again from it', async () => {
    await drawn();
    type('/');
    await flush();
    tap('Minimize skills');
    await flush();
    expect(options()).toEqual([]);
    expect(button('Show skills')!.textContent).toBe('Skills4 available');
    type('re');
    await flush();
    expect(button('Show skills')!.textContent).toBe('Skills2 available');
    tap('Show skills');
    await flush();
    expect(button('Show skills')).toBeNull();
    expect(options()).toEqual(['/review', '/codex:rescue']);
  });

  it('lets Enter send while minimized, and opens in full after the send', async () => {
    const sent: Array<string> = [];
    await drawn(sent);
    type('/re');
    await flush();
    tap('Minimize skills');
    await flush();
    press('Enter');
    expect(sent).toEqual(['/re']);
    type(' /');
    await flush();
    expect(options()).toHaveLength(4);
  });

  it('stays while the caret is in the word, and shows again when it comes back', async () => {
    await drawn();
    type('/re then');
    await flush();
    expect(options()).toEqual([]);
    caretAt(2);
    await flush();
    expect(options()).toEqual(['/review', '/codex:rescue']);
    caretAt(8);
    await flush();
    expect(options()).toEqual([]);
  });

  it('opens for a word the menu did not see typed, as a composing keyboard types it', async () => {
    await drawn();
    act(() =>
      view().dispatch({
        changes: { from: 0, insert: '/re' },
        selection: { anchor: 3 },
      }),
    );
    await flush();
    expect(options()).toEqual(['/review', '/codex:rescue']);
  });

  it('keeps a name with a colon matched as it is typed', async () => {
    await drawn();
    type('/codex:res');
    await flush();
    expect(options()).toEqual(['/codex:rescue']);
  });

  it('stays open on a press or scroll outside while the editor keeps focus', async () => {
    await drawn();
    const outside = document.createElement('p');
    document.body.append(outside);
    type('/re');
    await flush();
    act(() => {
      outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      outside.dispatchEvent(new Event('scroll', { bubbles: true }));
    });
    await flush();
    expect(options()).toEqual(['/review', '/codex:rescue']);
    outside.remove();
  });

  it('closes on Escape, and opens again when the caret comes back', async () => {
    await drawn();
    type('/re');
    await flush();
    press('Escape');
    await flush();
    expect(options()).toEqual([]);
    type('v');
    await flush();
    expect(options()).toEqual([]);
    caretAt(2);
    await flush();
    expect(options()).toEqual(['/review', '/codex:rescue']);
  });

  it('closes, bar and all, once the editor loses focus', async () => {
    await drawn();
    type('/');
    await flush();
    tap('Minimize skills');
    await flush();
    expect(button('Show skills')).not.toBeNull();
    act(() => view().contentDOM.blur());
    await flush();
    expect(button('Show skills')).toBeNull();
    expect(options()).toEqual([]);
  });

  it('draws in the box, over it, and picks what the arrows highlight', async () => {
    await drawn();
    type('/');
    await flush();
    const list = document.querySelector('[role="listbox"]')!;
    expect(list.closest('[data-composer-box]')).not.toBeNull();
    const highlighted = () =>
      document.querySelector('[role="option"][aria-selected="true"]')
        ?.textContent;
    expect(highlighted()).toBe('/deploy');
    press('ArrowDown');
    press('ArrowDown');
    expect(highlighted()).toBe('/codex:rescue');
    press('ArrowUp');
    expect(highlighted()).toBe('/review');
    expect(view().contentDOM.getAttribute('aria-activedescendant')).toBe(
      document.querySelector('[role="option"][aria-selected="true"]')!.id,
    );
    press('Enter');
    expect(text()).toBe('/review ');
  });

  it('picks on a tap, never on a finger lifted after scrolling the list', async () => {
    await drawn();
    type('/');
    await flush();
    const row = document.querySelectorAll('[role="option"]')[1]!;
    act(() => {
      row.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      row.dispatchEvent(new Event('pointerup', { bubbles: true }));
    });
    await flush();
    expect(text()).toBe('/');
    act(() => {
      row.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true }),
      );
    });
    expect(text()).toBe('/review ');
  });

  it('says so when nothing matches, instead of closing', async () => {
    await drawn();
    type('/zzz');
    await flush();
    expect(document.body.textContent).toContain('No matching skills');
    expect(button('Minimize skills')).not.toBeNull();
  });
});

describe('files', () => {
  const pasted = (files: ReadonlyArray<File>, target: EventTarget) =>
    act(() => {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.assign(event, {
        clipboardData: { files, types: ['Files'], getData: () => '' },
      });
      target.dispatchEvent(event);
    });

  it('hands files pasted on it to onFiles', async () => {
    const onFiles = vi.fn();
    draw(<PromptEditor label="Prompt" onFiles={onFiles} />);
    await loaded();
    const file = new File(['x'], 'shot.png', { type: 'image/png' });
    pasted([file], view().contentDOM);
    expect(onFiles).toHaveBeenCalledWith([file]);
  });

  it('takes a paste anywhere on the page only when asked to', async () => {
    const onFiles = vi.fn();
    const outside = document.createElement('p');
    document.body.append(outside);
    draw(<PromptEditor label="Prompt" onFiles={onFiles} />);
    await loaded();
    const file = new File(['x'], 'notes.md');
    pasted([file], outside);
    expect(onFiles).not.toHaveBeenCalled();
    draw(<PromptEditor label="Prompt" onFiles={onFiles} wholePage />);
    pasted([file], outside);
    expect(onFiles).toHaveBeenCalledWith([file]);
    outside.remove();
  });

  it('picks files with the paperclip', () => {
    const onFiles = vi.fn();
    draw(<PromptAttach onFiles={onFiles} />);
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['x'], 'a.txt');
    Object.defineProperty(input, 'files', {
      value: [file],
      configurable: true,
    });
    act(() => input.dispatchEvent(new Event('change', { bubbles: true })));
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(
      host.querySelector('button[aria-label="Attach files"]'),
    ).not.toBeNull();
  });
});
