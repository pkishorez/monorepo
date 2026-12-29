import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CoverEdges } from '../view/shared/index.ts';

it('Connect’s own styles, added while the cover shows, never hide the staging band', () => {
  expect(renderToStaticMarkup(<CoverEdges />)).not.toMatch(/["\s]hidden["\s]/);
});
