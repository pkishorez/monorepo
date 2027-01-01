import { View } from '@kestack/kabuki/react';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { BigPicture } from '../shared/big-picture/index.ts';
import { BigPicturePage } from './actor.ts';
import { hasBigPicture } from './big-pictures.ts';
import { PackageHeader } from './package-header.tsx';

export default View.make(BigPicturePage, ({ props: { name } }) => (
  <Page scroll={false} header={<PackageHeader name={name} />}>
    {hasBigPicture(name) ? (
      <BigPicture />
    ) : (
      <p className="p-6 text-lede">Not made yet.</p>
    )}
  </Page>
));
