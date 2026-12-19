import { describe, expect, it } from 'vitest';
import { pkg, repo } from './repo.ts';

const withConfig = (config: string) =>
  repo({
    'a/package.json': pkg('a'),
    'a/monoverse.json': config,
    'a/src/index.ts': '',
  }).problems;

describe('monoverse.json', () => {
  it('says where it cannot be read', () => {
    expect(withConfig('{ nope')[0]).toMatch(
      /^a\/monoverse\.json:1 monoverse\.json is not JSON/,
    );
    expect(withConfig('[]')).toEqual([
      'a/monoverse.json:1 monoverse.json must be an object.',
    ]);
  });

  it('names a key it does not know, on its line', () => {
    expect(withConfig('{\n  "areas": {}\n}')).toEqual([
      'a/monoverse.json:2 monoverse.json has "areas", which is not one of its keys: covers, exports, folders, exceptions.',
    ]);
  });

  it('names what replaced a key from before 0.0.1', () => {
    expect(withConfig('{\n  "sourceRoots": ["src"]\n}')).toEqual([
      'a/monoverse.json:2 monoverse.json has "sourceRoots", which is not one of its keys: covers, exports, folders, exceptions. Rename it to "covers".',
    ]);
    expect(withConfig('{\n  "preset": "default"\n}')).toEqual([
      'a/monoverse.json:2 monoverse.json has "preset", which is not one of its keys: covers, exports, folders, exceptions. Presets are gone: list who may import each folder under "folders", and each export under "exports".',
    ]);
  });

  it('takes a door as "*", a list, or for and why', () => {
    expect(
      withConfig(
        JSON.stringify({ folders: { 'src/x': { for: 'all', why: 'w' } } }),
      ),
    ).toEqual([
      'a/monoverse.json:1 monoverse.json "folders"."src/x" must be "*", a list of folders, or { "for": …, "why": "…" }.',
    ]);
    expect(
      withConfig(
        JSON.stringify({ folders: { 'src/x': { for: '*', why: '' } } }),
      ),
    ).toEqual([
      'a/monoverse.json:1 monoverse.json "folders"."src/x".why must say why, in words.',
    ]);
  });

  it('wants a why on every exception', () => {
    expect(
      withConfig(
        JSON.stringify(
          { exceptions: [{ from: 'src/a', to: 'src/b' }] },
          null,
          2,
        ),
      ),
    ).toEqual([
      'a/monoverse.json:4 monoverse.json "exceptions"[0] needs "why": an exception says why the rule bends here.',
    ]);
  });

  it('wants covers as a list of globs', () => {
    expect(withConfig('{ "covers": "src" }')).toEqual([
      'a/monoverse.json:1 monoverse.json "covers" must be a list of folder globs; leave it out to cover the whole package.',
    ]);
  });

  it('is fine empty: then only the parent to child rule holds', () => {
    expect(withConfig('{}')).toEqual([]);
  });
});
