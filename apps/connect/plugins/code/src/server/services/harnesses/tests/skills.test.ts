import { describe, expect, it } from 'vitest';
import { claudeSkill } from '../real/drive/claude.ts';
import { codexSkill } from '../real/drive/codex.ts';

describe('where a skill comes from', () => {
  const project = new Set(['deploy', 'release']);
  const personal = new Set(['review', 'deploy']);
  const claude = (name: string) =>
    claudeSkill({ name, description: '' }, project, personal);

  it('reads a Claude skill from the folder it is in, the personal one first, as Claude runs it', () => {
    expect(claude('deploy').source).toBe('personal');
    expect(claude('review').source).toBe('personal');
    expect(claude('release').source).toBe('project');
  });

  it('names the plugin of a Claude skill from its prefix', () => {
    expect(claude('codex:rescue')).toMatchObject({
      source: 'plugin',
      plugin: 'codex',
    });
  });

  it('keeps a Claude skill found nowhere as other', () => {
    expect(claude('docx').source).toBe('other');
  });

  it('reads a Codex skill from its scope, or its plugin', () => {
    const codex = (
      scope: 'user' | 'repo' | 'system' | 'admin',
      pluginId: string | null = null,
    ) => codexSkill({ name: 'a', description: '', scope, pluginId });
    expect(codex('repo').source).toBe('project');
    expect(codex('user').source).toBe('personal');
    expect(codex('system').source).toBe('system');
    expect(codex('admin').source).toBe('system');
    expect(codex('user', 'figma@openai-curated')).toMatchObject({
      source: 'plugin',
      plugin: 'figma',
    });
  });
});
