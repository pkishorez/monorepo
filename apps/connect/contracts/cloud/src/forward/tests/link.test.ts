import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { isFilePath, LinkAsked } from '@kestack/connect-plugin-contract/shared';
import {
  type FileLink,
  LINK_MAX_AGE,
  readFileLink,
  signFileLink,
  verifyFileLink,
} from '../index.js';

const NOW = 1_765_000_000_000;

const link: FileLink = {
  user: 'ada',
  plugin: 'video',
  computer: 'c1',
  path: 'videos/talk.mp4',
  until: NOW + LINK_MAX_AGE,
};

describe('a signed file link', () => {
  it('names one file on one Computer for one Plugin and User, and is accepted with the Computer Key until it ends', async () => {
    const token = await signFileLink('key', link);
    expect(readFileLink(token)).toEqual(link);
    expect(await verifyFileLink('key', token, NOW)).toEqual(link);
    expect(await verifyFileLink('key', token, link.until)).toEqual(link);
  });

  it('is refused once expired, with another Computer Key, or altered', async () => {
    const token = await signFileLink('key', link);
    expect(await verifyFileLink('key', token, link.until + 1)).toBeNull();
    expect(await verifyFileLink('other', token, NOW)).toBeNull();
    const forged = await signFileLink('other', {
      ...link,
      path: 'videos/other.mp4',
    });
    const [body] = forged.split('.');
    const [, signature] = token.split('.');
    expect(await verifyFileLink('key', `${body}.${signature}`, NOW)).toBeNull();
    expect(await verifyFileLink('key', `${token}x`, NOW)).toBeNull();
    expect(await verifyFileLink('key', 'nonsense', NOW)).toBeNull();
  });

  it('is refused when it claims to last longer than a day', async () => {
    const token = await signFileLink('key', {
      ...link,
      until: NOW + LINK_MAX_AGE * 2,
    });
    expect(await verifyFileLink('key', token, NOW)).toBeNull();
  });

  it('is asked for a path under files/ with no way out of it', () => {
    expect(isFilePath('videos/talk.mp4')).toBe(true);
    for (const path of [
      '',
      '../db.sqlite',
      'videos/../../x',
      'a//b',
      './a',
      'a?b',
      'a#b',
      'a\\b',
      '/abs',
    ])
      expect(isFilePath(path)).toBe(false);
    expect(() =>
      Schema.decodeUnknownSync(LinkAsked)({ computer: 'c1', path: '../x' }),
    ).toThrow();
  });
});
