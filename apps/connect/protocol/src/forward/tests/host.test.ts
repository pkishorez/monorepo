import { describe, expect, it } from 'vitest';
import {
  callerOfKey,
  connectHost,
  isPluginName,
  mayReach,
  pageHost,
  pageOfHost,
  pageOrigin,
  pluginKey,
} from '../index.js';

describe('page hosts', () => {
  it('reads a Plugin in production', () => {
    expect(pageOfHost('todos-plugin.kishore.app')).toEqual({
      stage: null,
      plugin: 'todos',
      zone: 'kishore.app',
    });
  });

  it('reads a Plugin in a pull request', () => {
    expect(pageOfHost('pr12-my-notes-plugin.kishore.app')).toEqual({
      stage: 'pr12',
      plugin: 'my-notes',
      zone: 'kishore.app',
    });
  });

  it('refuses hosts that are not a Plugin page, and the old owner tags', () => {
    expect(pageOfHost('connect.kishore.app')).toBeNull();
    expect(pageOfHost('-plugin.kishore.app')).toBeNull();
    expect(pageOfHost('todos-plugin')).toBeNull();
    expect(pageOfHost('notes--0a1b2c3d4e-plugin.kishore.app')).toBeNull();
  });

  it('refuses a Plugin named after Connect', () => {
    expect(pageOfHost('connect-plugin.kishore.app')).toBeNull();
    expect(isPluginName('connect')).toBe(false);
    expect(isPluginName('my--notes')).toBe(false);
    expect(isPluginName('notes')).toBe(true);
  });

  it('writes back the host it reads', () => {
    const host = 'pr3-todos-plugin.kishore.computer';
    expect(pageHost(pageOfHost(host)!)).toBe(host);
  });

  it("finds a page's Connect and a Connect's page", () => {
    expect(connectHost({ stage: 'pr7', zone: 'kishore.app' })).toBe(
      'pr7-connect.kishore.app',
    );
    expect(pageOrigin('https://pr7-connect.kishore.app', 'todos')).toBe(
      'https://pr7-todos-plugin.kishore.app',
    );
    expect(pageOrigin('https://connect.kishore.app', 'notes')).toBe(
      'https://notes-plugin.kishore.app',
    );
  });
});

describe('plugin keys', () => {
  it('names its caller and differs per Plugin and Computer Key', async () => {
    const todos = await pluginKey('secret', 'todos');
    expect(callerOfKey(todos)).toBe('todos');
    expect(todos).toBe(await pluginKey('secret', 'todos'));
    expect(todos).not.toBe(await pluginKey('secret', 'board'));
    expect(todos).not.toBe(await pluginKey('other', 'todos'));
  });

  it('lets a Plugin reach itself and what it uses', () => {
    expect(mayReach('todos', [], 'todos')).toBe(true);
    expect(mayReach('todos', [], 'board')).toBe(false);
    expect(mayReach('board', ['todos'], 'todos')).toBe(true);
    expect(mayReach('bot', '*', 'anything')).toBe(true);
  });
});
