import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const ui = join(import.meta.dirname, '../../..');

it('the page alone reads the device’s safe areas, so a frame can set them', () => {
  const reading = globSync('**/*.{ts,tsx,css}', { cwd: ui }).filter(
    (file) =>
      !file.includes('tests/') &&
      readFileSync(join(ui, file), 'utf8').includes('env(safe-area-inset'),
  );
  expect(reading).toEqual(['foundations/page/page.css']);
});
