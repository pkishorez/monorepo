import { expect, it } from 'vitest';
import { problemsIn } from '../../shared/big-picture/testing.ts';
import { PACKAGES } from '../../shared/packages/index.ts';
import { bigPictureFor } from '../big-pictures.ts';

const pictures = PACKAGES.flatMap(({ name }) => {
  const picture = bigPictureFor(name);
  return picture ? [{ name, picture }] : [];
});

it.each(pictures)(
  '$name says every sentence, and its films follow the words',
  ({ picture }) => {
    expect(problemsIn(picture)).toEqual([]);
  },
);
