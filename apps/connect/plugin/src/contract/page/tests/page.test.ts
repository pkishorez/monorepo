import { describe, expect, it } from 'vitest';
import {
  callerOfKey,
  connectHost,
  isPluginId,
  ofPluginId,
  mayReach,
  ownerTag,
  pageHost,
  pageOfHost,
  pageOrigin,
  pluginId,
  pluginKey,
} from '../index.js';

describe('page hosts', () => {
  it('reads an official Plugin in production', () => {
    expect(pageOfHost('todos-plugin.kishore.app')).toEqual({
      stage: null,
      plugin: 'todos',
      owner: null,
      zone: 'kishore.app',
    });
  });

  it('reads a Plugin in a pull request', () => {
    expect(pageOfHost('pr12-my-notes-plugin.kishore.app')).toEqual({
      stage: 'pr12',
      plugin: 'my-notes',
      owner: null,
      zone: 'kishore.app',
    });
  });

  it("reads one of a User's own Plugins, tagged with its owner", () => {
    expect(pageOfHost('notes--0a1b2c3d4e-plugin.kishore.app')).toEqual({
      stage: null,
      plugin: 'notes',
      owner: '0a1b2c3d4e',
      zone: 'kishore.app',
    });
    expect(
      pageOrigin('https://pr7-connect.kishore.app', 'notes', '0a1b2c3d4e'),
    ).toBe('https://pr7-notes--0a1b2c3d4e-plugin.kishore.app');
  });

  it("keys one of a User's own Plugins by its name and owner, apart from an Official Plugin of that name", () => {
    expect(pluginId('notes', null)).toBe('notes');
    expect(pluginId('notes', '0a1b2c3d4e')).toBe('notes--0a1b2c3d4e');
    expect(ofPluginId('notes--0a1b2c3d4e')).toEqual({
      plugin: 'notes',
      owner: '0a1b2c3d4e',
    });
    expect(ofPluginId('notes')).toEqual({ plugin: 'notes', owner: null });
    expect(isPluginId('notes--0a1b2c3d4e')).toBe(true);
    expect(isPluginId('notes--xyz')).toBe(false);
    expect(isPluginId('connect')).toBe(false);
  });

  it('tags an owner with ten hex characters of their id', async () => {
    const tag = await ownerTag('user-ada');
    expect(tag).toMatch(/^[a-f0-9]{10}$/);
    expect(await ownerTag('user-ada')).toBe(tag);
    expect(await ownerTag('user-grace')).not.toBe(tag);
  });

  it('refuses hosts that are not a Plugin page', () => {
    expect(pageOfHost('connect.kishore.app')).toBeNull();
    expect(pageOfHost('-plugin.kishore.app')).toBeNull();
    expect(pageOfHost('todos-plugin')).toBeNull();
    expect(pageOfHost('notes--0A1B-plugin.kishore.app')).toBeNull();
  });

  it("refuses a Plugin named after Connect, whose key would be Connect's", () => {
    expect(pageOfHost('connect-plugin.kishore.app')).toBeNull();
    expect(pageOfHost('connect--0a1b2c3d4e-plugin.kishore.app')).toBeNull();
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
