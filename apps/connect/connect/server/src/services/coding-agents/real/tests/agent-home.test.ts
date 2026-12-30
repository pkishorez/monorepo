import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { agentHomeAt, makeHomeFor } from '../agent-home.ts';
import { programIn } from '../open-agent.ts';

const root = realpathSync(mkdtempSync(join(tmpdir(), 'coding-agents-')));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const NO_HOMES = {
  Claude: '/no/claude',
  Codex: '/no/codex',
  Antigravity: '/no/gemini',
};

const homeAt = (folder: string) => agentHomeAt(folder, NO_HOMES);

const folderWith = (name: string, ...entries: ReadonlyArray<string>) => {
  const folder = join(root, name);
  mkdirSync(folder, { recursive: true });
  for (const entry of entries)
    if (entry.endsWith('/')) mkdirSync(join(folder, entry));
    else writeFileSync(join(folder, entry), '');
  return folder;
};

describe('on this Computer', () => {
  it('tells a home of Claude from one of Codex', () => {
    const work = folderWith('claude-work', '.claude.json');
    const old = folderWith('claude-old', 'projects/', 'history.jsonl');
    const codex = folderWith('codex', 'auth.json', 'sessions/');
    expect(homeAt(work)).toEqual({ kind: 'Claude', home: work });
    expect(homeAt(old)).toEqual({ kind: 'Claude', home: old });
    expect(homeAt(codex)).toEqual({ kind: 'Codex', home: codex });
    expect(homeAt(folderWith('project', 'config.toml'))).toBeNull();
    expect(homeAt(folderWith('empty'))).toBeNull();
  });

  it('knows a home of Codex that was only signed in to', () => {
    const fresh = folderWith('codex-new', 'auth.json', 'tmp/');
    expect(homeAt(fresh)).toEqual({ kind: 'Codex', home: fresh });
    expect(homeAt(folderWith('other', 'auth.json'))).toBeNull();
  });

  it('makes a new home beside the usual one, and never in one that is there', () => {
    const homes = { ...NO_HOMES, Claude: join(root, 'fresh') };
    folderWith('fresh-2');
    expect(Effect.runSync(makeHomeFor('Claude', homes))).toEqual({
      kind: 'Claude',
      home: join(root, 'fresh-3'),
    });
    expect(existsSync(join(root, 'fresh-3'))).toBe(true);
  });

  it('always knows the usual homes, also with nothing in them', () => {
    const Claude = folderWith('usual-claude');
    const Codex = join(root, 'usual-codex');
    const homes = { ...NO_HOMES, Claude, Codex };
    expect(agentHomeAt(Claude, homes)).toEqual({
      kind: 'Claude',
      home: Claude,
    });
    expect(agentHomeAt(Codex, homes)).toEqual({ kind: 'Codex', home: Codex });
  });

  it('takes a link to a home as that home, so none is added twice', () => {
    const work = folderWith('linked', '.claude.json');
    symlinkSync(work, join(root, 'link'));
    expect(homeAt(join(root, 'link'))?.home).toBe(work);
  });

  it('looks for a program folder by folder', () => {
    const programs = folderWith('programs', 'codex');
    chmodSync(join(programs, 'codex'), 0o755);
    expect(programIn(`/gone::${programs}`, 'codex')).toBe(
      join(programs, 'codex'),
    );
    expect(programIn('/gone', 'codex')).toBeUndefined();
  });
});
