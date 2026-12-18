import { StrictMode } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

export const draw = (app: ReactNode) => {
  const root = document.getElementById('root');
  if (root === null) throw new Error('The root element is missing.');
  createRoot(root).render(<StrictMode>{app}</StrictMode>);
};
