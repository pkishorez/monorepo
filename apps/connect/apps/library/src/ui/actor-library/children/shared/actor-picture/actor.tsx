import { View } from '@kestack/kabuki/react';
import { Picture as KeptPicture } from '../../../../replica/index.ts';
import { PictureShape } from './shape.ts';
import { pictureSource } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Picture = PictureShape.build({
  init: () => ({}),
  data: { picture: KeptPicture.read(({ props }) => props) },
});

export const PictureView = View.make(Picture, (self) => (
  <Body root={self.root} src={pictureSource(self)} />
));
