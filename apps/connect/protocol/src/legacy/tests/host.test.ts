import { describe, expect, it } from 'vitest';
import {
  connectHost,
  isPluginName,
  pageHost,
  pageOfHost,
  pageOrigin,
} from '../../forward/index.js';

describe('page hosts', () => {
  it('reads a Plugin in production', () => {
    expect(pageOfHost('todos-plugin.kishore.app')).toEqual({
      stage: null,
      plugin: 'todos',
      zone: 'kishore.app',
    });
  });

  it('reads a Plugin in a pull request', () => {
    expect(pageOfHost('my-notes-plugin-pr12.kishore.app')).toEqual({
      stage: 'pr12',
      plugin: 'my-notes',
      zone: 'kishore.app',
    });
    expect(pageOfHost('todos-plugin-demo.kishore.test')).toEqual({
      stage: 'demo',
      plugin: 'todos',
      zone: 'kishore.test',
    });
  });

  it('reads the old stage-first host as a production Plugin of that name', () => {
    expect(pageOfHost('pr12-notes-plugin.kishore.app')).toEqual({
      stage: null,
      plugin: 'pr12-notes',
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
    const host = 'todos-plugin-pr3.kishore.computer';
    expect(pageHost(pageOfHost(host)!)).toBe(host);
  });

  it("finds a page's Connect and a Connect's page", () => {
    expect(connectHost({ stage: 'pr7', zone: 'kishore.app' })).toBe(
      'pr7-connect.kishore.app',
    );
    expect(pageOrigin('https://pr7-connect.kishore.app', 'todos')).toBe(
      'https://todos-plugin-pr7.kishore.app',
    );
    expect(pageOrigin('https://connect.kishore.app', 'notes')).toBe(
      'https://notes-plugin.kishore.app',
    );
  });
});
