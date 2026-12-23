import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { Picture } from '../../../../replica/index.ts';

export const PictureShape = Actor.define('Picture', {
  description: 'The picture of one video, kept on this device once it was read',
  requires: Replica.requires(Picture),
  props: { computerId: Schema.String, path: Schema.String },
  data: { picture: Picture.data },
});
