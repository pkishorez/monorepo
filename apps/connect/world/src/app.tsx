import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { CloudUiView } from '@kestack/connect-cloud-ui';
import { connect, makeLink } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { layer, world } from './world.ts';
import './styles.css';

export const link = makeLink();

export const Connect = View.app(CloudUiView, {
  layer,
  input: () => ({ startsCovered: false }),
  name: 'Connect (fake)',
  attach: [connect({ world, link })],
});

export const draw = (page: ReactNode) => {
  const root = document.getElementById('root');
  if (root === null) throw new Error('The root element is missing.');
  createRoot(root).render(page);
};
