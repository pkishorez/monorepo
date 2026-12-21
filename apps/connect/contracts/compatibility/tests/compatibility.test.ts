import { describe, expect, it } from 'vitest';
import {
  checkAbout,
  checkNeeds,
  checkCompatibility,
  compatibilityMessage,
  needsMessage,
  PROVIDED_TO_APPS,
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

describe('what an App needs, against what Connect provides', () => {
  const provides = { 'a/for-b': '1.3', 'c/for-d': '2.0' };

  it('fits when every contract it needs is answered well enough', () => {
    expect(
      checkNeeds({ 'a/for-b': '1.2', 'c/for-d': '2.0' }, provides).map(
        ({ compatibility }) => compatibility,
      ),
    ).toEqual(['compatible', 'compatible']);
  });

  it('knows no contract named like a property every object has', () => {
    expect(checkNeeds({ toString: '1.0' }, provides)).toEqual([
      {
        contract: 'toString',
        builtWith: '1.0',
        provider: null,
        compatibility: 'provider-too-old',
      },
    ]);
  });

  it('says who is too old, contract by contract', () => {
    expect(
      checkNeeds({ 'a/for-b': '1.4', 'c/for-d': '1.0' }, provides),
    ).toEqual([
      {
        contract: 'a/for-b',
        builtWith: '1.4',
        provider: '1.3',
        compatibility: 'provider-too-old',
      },
      {
        contract: 'c/for-d',
        builtWith: '1.0',
        provider: '2.0',
        compatibility: 'caller-too-old',
      },
    ]);
  });

  it('counts a contract that is not answered at all as a provider too old', () => {
    const [missing] = checkNeeds({ 'e/for-f': '1.0' }, provides);
    expect(missing).toEqual({
      contract: 'e/for-f',
      builtWith: '1.0',
      provider: null,
      compatibility: 'provider-too-old',
    });
    expect(needsMessage('Todos 1.0.0', 'Connect 1.0.0', missing!)).toBe(
      'Connect 1.0.0 must be updated: Todos 1.0.0 needs e/for-f 1.0, and Connect 1.0.0 does not answer it',
    );
  });

  it('says it in words, and who must be updated', () => {
    const [connectTooOld, appTooOld] = checkNeeds(
      { 'a/for-b': '1.4', 'c/for-d': '1.0' },
      provides,
    );
    expect(needsMessage('Todos 1.0.0', 'Connect 1.0.0', connectTooOld!)).toBe(
      'Connect 1.0.0 must be updated: Todos 1.0.0 needs a/for-b 1.4, and Connect 1.0.0 answers a/for-b 1.3',
    );
    expect(needsMessage('Todos 1.0.0', 'Connect 1.0.0', appTooOld!)).toBe(
      'Todos 1.0.0 must be updated: it was built with c/for-d 1.0, and Connect 1.0.0 answers c/for-d 2.0',
    );
  });

  it('names what this Connect answers to Apps', () => {
    expect(Object.keys(PROVIDED_TO_APPS)).toEqual([
      'connect-server/for-app-server',
      'connect-ui/for-app-ui',
    ]);
  });
});
