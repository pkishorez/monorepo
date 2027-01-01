import { View } from '@kestack/kabuki/react';
import { BigPicturePage, PackagePage } from './actor.ts';

export { hasBigPicture } from './big-pictures.ts';

export const PackageView = View.lazy(
  PackagePage,
  () => import('./package.view.tsx'),
);

export const BigPictureView = View.lazy(
  BigPicturePage,
  () => import('./big-picture.view.tsx'),
);
