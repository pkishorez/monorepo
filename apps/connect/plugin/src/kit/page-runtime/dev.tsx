import type { CSSProperties } from 'react';
import type { FrameProps } from './app.js';
import type { PageChrome } from './ui-host.js';

const NOTE: CSSProperties = {
  display: 'grid',
  placeItems: 'center',
  minHeight: '100dvh',
  padding: 24,
  font: '15px/1.5 system-ui, sans-serif',
  opacity: 0.7,
};

const said = (phase: FrameProps['phase']) => {
  switch (phase._tag) {
    case 'Opening':
      return 'Opening…';
    case 'NoComputer':
      return `No Computer runs ${phase.title} yet.`;
    case 'Failed':
      return phase.why;
    case 'Unreachable':
      return `Can’t reach ${phase.computers.join(', ')}.`;
    default:
      return phase._tag;
  }
};

export function DevFrame({ phase, children }: FrameProps) {
  return phase._tag === 'Ready' ? children : <p style={NOTE}>{said(phase)}</p>;
}

const TOAST: Partial<CSSStyleDeclaration> = {
  position: 'fixed',
  insetInline: '0',
  bottom: 'max(16px, env(safe-area-inset-bottom))',
  margin: '0 auto',
  width: 'fit-content',
  maxWidth: 'calc(100% - 32px)',
  padding: '10px 14px',
  borderRadius: '10px',
  font: '14px/1.4 system-ui, sans-serif',
  background: 'CanvasText',
  color: 'Canvas',
  zIndex: '2147483647',
};

export const devChrome: PageChrome = {
  toast: (text) => {
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.textContent = text;
    Object.assign(toast.style, TOAST);
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  },
  confirm: ({ title, body }) =>
    Promise.resolve(window.confirm(`${title}\n\n${body}`)),
};
