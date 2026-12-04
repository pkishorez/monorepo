import { describe, expect, it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import {
  claudePermission,
  CodePlugin,
  HARNESSES,
  levelsOf,
  MODELS,
  PERMISSIONS,
  Project,
  Session,
} from '../contract/index.ts';

describe('the Plugin Contract', () => {
  it('is the code Plugin, with no MCP of its own', () => {
    expect(CodePlugin.name).toBe('code');
    expect(CodePlugin.mcp).toBe(false);
  });

  it('upgrades every Session and Project any version could have stored', async () => {
    await expectUpgradable(Session);
    await expectUpgradable(Project);
  });

  it('offers each harness Default first', () => {
    for (const harness of HARNESSES)
      expect(MODELS[harness][0]).toMatchObject({
        id: 'default',
        name: 'Default',
      });
  });

  it('maps every permission level to what each harness can do', () => {
    expect(levelsOf('claude')).toEqual(['ask', 'auto', 'full']);
    expect(levelsOf('codex')).toEqual(['ask', 'auto', 'full']);
    expect(levelsOf('antigravity')).toEqual(['ask', 'auto']);
    expect(PERMISSIONS.codex.full).toEqual({
      sandbox: 'danger-full-access',
      approvalPolicy: 'never',
    });
  });

  it("runs Claude's Auto as accept edits on a model with no auto mode", () => {
    expect(claudePermission('auto', true).permissionMode).toBe('auto');
    expect(claudePermission('auto', false).permissionMode).toBe('acceptEdits');
    expect(claudePermission('ask', false).permissionMode).toBe('plan');
  });
});
