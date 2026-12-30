import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../button/index.ts';
import type { ButtonProps } from '../../button/index.ts';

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

const draw = async (props: ButtonProps) => {
  await act(async () => root.render(<Button {...props} />));
  return host.firstElementChild as HTMLElement;
};

describe('Roll, in a Button', () => {
  it('ends with the new words alone, and is read out as only what it says', async () => {
    const labels = ['Save', 'Saving…', 'Saved'];
    const button = await draw({ labels, children: 'Save' });
    expect(button.textContent).toBe('Save');
    await draw({ labels, children: 'Saving…' });
    await draw({ labels, children: 'Saved' });
    await vi.waitFor(() => expect(button.textContent).toBe('Saved'));
  });

  it('leaves a label that holds more than words as it is', async () => {
    const button = await draw({ children: <b>Save</b> });
    expect(button.querySelector('b')?.textContent).toBe('Save');
  });
});
