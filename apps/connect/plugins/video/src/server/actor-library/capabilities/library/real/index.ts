import { Layer } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { type LibraryShape, libraryOf } from '../../../logic/shared/index.ts';
import { Library } from '../contract/index.ts';

export const libraryLayer = (self: SelfOf<typeof LibraryShape>) =>
  Layer.effect(Library, libraryOf(self));
