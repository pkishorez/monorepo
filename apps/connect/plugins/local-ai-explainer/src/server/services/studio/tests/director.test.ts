import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { skill } from '../real/lesson.ts';
import { clean } from '../real/clean.ts';
it('uses the documented director instructions when packaged', () => {
  expect(
    readFileSync(
      new URL(
        '../../../../../skills/ai-explainer-director/SKILL.md',
        import.meta.url,
      ),
      'utf8',
    ).trim(),
  ).toBe(skill.trim());
});
it('keeps private payloads and credentials out of the session feed', () => {
  const text = clean([
    { type: 'thinking', text: 'hidden' },
    {
      type: 'message',
      message: 'visible',
      env: { token: 'secret' },
      authorization: 'secret',
      detail: 'Bearer hidden',
    },
  ]);
  expect(text).toContain('visible');
  expect(text).not.toMatch(/secret|hidden/);
});
