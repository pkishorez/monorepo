import { describe, expect, it } from 'vitest';
import {
  checkAbout,
  checkCompatibility,
  compatibilityMessage,
} from '../index.ts';

describe('checkCompatibility', () => {
  it.each([
    ['1.2', '1.2', 'compatible'],
    ['1.2', '1.3', 'compatible'],
    ['1.2', '1.10', 'compatible'],
    ['1.2', '1.1', 'provider-too-old'],
    ['1.10', '1.9', 'provider-too-old'],
    ['2.0', '1.9', 'provider-too-old'],
    ['1.9', '2.0', 'caller-too-old'],
    ['9.0', '10.0', 'caller-too-old'],
  ])('built with %s, and the provider is %s', (builtWith, provider, answer) => {
    expect(checkCompatibility({ builtWith, provider })).toBe(answer);
  });
});

describe('the message', () => {
  const cloudIs = (version: string) =>
    compatibilityMessage(
      'Launcher',
      checkAbout('1.4')({ name: 'Cloud', description: '', version }),
    );

  it('says who must be updated', () => {
    expect(cloudIs('1.5')).toBe('Launcher is compatible with Cloud 1.5');
    expect(cloudIs('2.0')).toBe(
      'Launcher must be updated: Launcher was built with Cloud 1.4, and Cloud is 2.0',
    );
    expect(cloudIs('1.3')).toBe(
      'Cloud must be updated: Launcher was built with Cloud 1.4, and Cloud is 1.3',
    );
  });
});
