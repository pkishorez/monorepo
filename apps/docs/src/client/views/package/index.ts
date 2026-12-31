import { View } from '@kestack/kabuki/react';
import { LessonPage, PackagePage } from './actor.ts';

export { lessonsIn } from './parts.ts';

export const PackageView = View.lazy(
  PackagePage,
  () => import('./package.view.tsx'),
);

export const LessonView = View.lazy(
  LessonPage,
  () => import('./lesson.view.tsx'),
);
