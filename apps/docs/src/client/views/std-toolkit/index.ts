import { View } from '@kestack/kabuki/react';
import { StdToolkit, TopicPage } from './actor.ts';

export const StdToolkitView = View.lazy(
  StdToolkit,
  () => import('./std-toolkit.view.tsx'),
);

export const TopicView = View.lazy(
  TopicPage,
  () => import('./topic-page.view.tsx'),
);
