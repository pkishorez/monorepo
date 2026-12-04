// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { STATUS_TONES, StatusDot } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('StatusDot', () => {
  it('draws each tone from its own app variable, hidden from screen readers', () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    act(() =>
      root.render(
        <>
          {STATUS_TONES.map((tone) => (
            <StatusDot key={tone} tone={tone} />
          ))}
        </>,
      ),
    );
    const dots = [...host.querySelectorAll('span')];
    expect(dots.map((dot) => dot.dataset.tone)).toEqual([...STATUS_TONES]);
    dots.forEach((dot, index) => {
      expect(dot.getAttribute('aria-hidden')).toBe('true');
      expect(dot.className).toContain(`--status-${STATUS_TONES[index]}`);
    });
    act(() => root.unmount());
  });
});
