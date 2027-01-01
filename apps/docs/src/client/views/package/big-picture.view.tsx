import { View } from '@kestack/kabuki/react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { BigPicture } from '../shared/big-picture/index.ts';
import { MenuButton } from '../shared/menu/index.ts';
import { BigPicturePage } from './actor.ts';
import { hasBigPicture } from './big-pictures.ts';

export default View.make(BigPicturePage, ({ props: { name } }) => (
  <Page
    scroll={false}
    header={
      <Header>
        <MenuButton />
        <HeaderTitle className="md:pl-6">{name}</HeaderTitle>
      </Header>
    }
  >
    {hasBigPicture(name) ? (
      <BigPicture />
    ) : (
      <p className="p-6 text-lede">Not made yet.</p>
    )}
  </Page>
));
