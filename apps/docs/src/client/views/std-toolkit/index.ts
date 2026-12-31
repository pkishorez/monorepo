import { View } from '@kestack/kabuki/react';
import { StdToolkit } from './actor.ts';

export const StdToolkitView = View.lazy(
  StdToolkit,
  () => import('./std-toolkit.view.tsx'),
);
