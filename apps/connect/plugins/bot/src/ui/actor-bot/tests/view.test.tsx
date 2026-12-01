import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Message } from '@kestack/connect-plugin-bot/api';
import { toolLineOf } from '../children/actor-chat/logic/shared/index.ts';
import { Thread } from '../children/actor-chat/view/thread.tsx';
import { ToolsPicker } from '../view/shared/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
Object.assign(Element.prototype, { getAnimations: () => [] });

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

const MCP = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  plugin: 'todos',
  instance: 'work',
  about: 'A short list of to-dos.',
  available: true,
  why: null,
};

type PickerProps = ComponentProps<typeof ToolsPicker>;

const picker = (over: Partial<PickerProps> = {}) => {
  const onSubmit = vi.fn<PickerProps['onSubmit']>();
  act(() =>
    root.render(
      <ToolsPicker
        mcps={[MCP]}
        listed
        unlisted={null}
        picked={[]}
        web={{ search: true, fetch: true }}
        busy={false}
        ready
        submit="Save tools"
        onSubmit={onSubmit}
        {...over}
      />,
    ),
  );
  return onSubmit;
};

const checkbox = (name: string) => {
  const found = [...host.querySelectorAll('label')].find((label) =>
    label.textContent?.includes(name),
  );
  return found?.querySelector<HTMLElement>('[role="checkbox"]') ?? null;
};

const legends = () =>
  [...host.querySelectorAll('legend')].map((legend) => legend.textContent);

const submit = () =>
  act(() =>
    host
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })),
  );

describe('the tools picker', () => {
  it('puts the Web group first, then each Plugin’s MCPs', () => {
    picker();
    expect(legends()).toEqual(['Web', 'Todos']);
    expect(host.textContent).toContain(
      'Claude looks things up with a web search.',
    );
    expect(host.textContent).toContain(
      'Claude opens a link and reads the page.',
    );
  });

  it('checks the web tools the chat has', () => {
    picker({ web: { search: true, fetch: false } });
    expect(checkbox('Search the web')?.getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(checkbox('Read web pages')?.getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  it('hands back the web tools and the MCPs as checked', () => {
    const onSubmit = picker();
    act(() => checkbox('Read web pages')!.click());
    act(() => checkbox('Ada-MacBook')!.click());
    submit();
    expect(onSubmit).toHaveBeenCalledWith({
      mcps: [{ computer: 'ada', plugin: 'todos', instance: 'work' }],
      web: { search: true, fetch: false },
    });
  });

  it('turns every web tool off when none is checked', () => {
    const onSubmit = picker({ web: { search: false, fetch: false } });
    submit();
    expect(onSubmit).toHaveBeenCalledWith({
      mcps: [],
      web: { search: false, fetch: false },
    });
  });

  it('holds the web switches still while it saves', () => {
    picker({ busy: true });
    expect(checkbox('Search the web')?.hasAttribute('data-disabled')).toBe(
      true,
    );
  });
});

describe('a reply in the thread', () => {
  it('shows a web search as a sentence, and the answer as markdown', () => {
    const message: Message = {
      id: 'r1',
      chat: 'one',
      role: 'assistant',
      state: 'done',
      createdAt: 1,
      parts: [
        {
          _tag: 'Tool',
          id: 's1',
          computer: '',
          plugin: '',
          instance: '',
          tool: 'WebSearch',
          input: '{"query":"Who won?"}',
          output: 'results',
          failed: false,
        },
        { _tag: 'Text', text: 'It was **Ada**.' },
      ],
    };
    act(() =>
      root.render(
        <Thread
          messages={[message]}
          loading={false}
          computerName="Ada-MacBook"
          lineOf={toolLineOf}
          placeOf={() => null}
        />,
      ),
    );
    const tools = host.querySelector('[aria-label="Tools Claude used"]');
    expect(tools?.textContent).toBe('Searched the web for “Who won?”');
    expect(host.querySelector('details')).toBeNull();
    expect(host.querySelector('strong')?.textContent).toBe('Ada');
  });

  const search = (id: string, over: object = {}) => ({
    _tag: 'Tool' as const,
    id,
    computer: '',
    plugin: '',
    instance: '',
    tool: 'WebSearch',
    input: JSON.stringify({ query: `query ${id}` }),
    output: 'results',
    failed: false,
    ...over,
  });

  const reply = (parts: Message['parts']) =>
    act(() =>
      root.render(
        <Thread
          messages={[
            {
              id: 'r1',
              chat: 'one',
              role: 'assistant',
              state: 'done',
              createdAt: 1,
              parts,
            },
          ]}
          loading={false}
          computerName="Ada-MacBook"
          lineOf={toolLineOf}
          placeOf={(tool) =>
            tool.computer === '' ? null : 'Ada-MacBook / work'
          }
        />,
      ),
    );

  it('folds a run of tools into one line, and opens to each of them', () => {
    reply([
      search('1'),
      search('2'),
      search('3', { failed: true }),
      {
        _tag: 'Tool',
        id: 'm',
        computer: 'ada',
        plugin: 'todos',
        instance: 'work',
        tool: 'list_todos',
        input: '{}',
        output: '[]',
        failed: false,
      },
      { _tag: 'Text', text: 'Done.' },
    ]);
    const tools = host.querySelector('details')!;
    expect(tools.open).toBe(false);
    expect(tools.querySelector('summary')?.textContent).toBe(
      'Searched the web 3 times and used 1 tool· 1 failed',
    );
    const lines = [...tools.querySelectorAll('li')].map(
      (line) => line.textContent,
    );
    expect(lines).toEqual([
      'Searched the web for “query 1”',
      'Searched the web for “query 2”',
      'Couldn’t search the web for “query 3”',
      'todos · list_todosAda-MacBook / work',
    ]);
  });

  it('says which tool runs while one does', () => {
    reply([search('1'), search('2', { output: null })]);
    const summary = host.querySelector('summary')!;
    expect(summary.textContent).toBe('Searching the web for “query 2”');
    expect(summary.querySelector('[aria-label="Running"]')).not.toBeNull();
  });

  it('draws a list a label line runs into as a list, its links opening a new tab', () => {
    reply([
      {
        _tag: 'Text',
        text: '**Verifiability**\n2. [Verifiers](https://example.com/v) first\n3. Specs',
      },
    ]);
    const label = host.querySelector('p[data-label]');
    expect(label?.textContent).toBe('Verifiability');
    const list = host.querySelector('.prose ol');
    expect(list?.getAttribute('start')).toBe('2');
    expect(list?.querySelectorAll('li')).toHaveLength(2);
    const link = host.querySelector('a')!;
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });
});
