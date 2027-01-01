import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

export const PackagePage = Actor.define('PackagePage', {
  props: { name: Schema.String },
}).build({});

export const BigPicturePage = Actor.define('BigPicturePage', {
  props: { name: Schema.String },
}).build({});
