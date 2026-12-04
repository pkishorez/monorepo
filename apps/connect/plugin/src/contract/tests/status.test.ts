import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { PluginStatus, statusLine, statusTone } from '../index.js';

describe('a Status', () => {
  it('is busy while it prepares or starts, whatever its line', () => {
    expect(statusTone({ _tag: 'Preparing' })).toBe('busy');
    expect(statusTone({ _tag: 'Starting', line: 'Downloading 40%' })).toBe(
      'busy',
    );
  });

  it('takes its colour from its kind once it is Ready', () => {
    expect(statusTone({ _tag: 'Ready' })).toBe('ready');
    expect(
      statusTone({ _tag: 'Ready', line: 'All good', kind: 'success' }),
    ).toBe('ready');
    expect(
      statusTone({ _tag: 'Ready', line: 'GitHub is down', kind: 'warning' }),
    ).toBe('busy');
    expect(
      statusTone({ _tag: 'Ready', line: 'Out of disk', kind: 'danger' }),
    ).toBe('failed');
  });

  it('is failed or idle as its host says', () => {
    expect(statusTone({ _tag: 'Failed', why: 'exited with 1' })).toBe('failed');
    expect(statusTone({ _tag: 'Stopped' })).toBe('idle');
    expect(statusTone(null)).toBe('idle');
  });

  it('says the line the Plugin set, else where it is', () => {
    expect(statusLine({ _tag: 'Ready', line: 'GitHub is down' })).toBe(
      'GitHub is down',
    );
    expect(statusLine({ _tag: 'Ready' })).toBe('Ready');
    expect(statusLine({ _tag: 'Starting', line: null })).toBe('Starting');
    expect(statusLine({ _tag: 'Failed', why: 'exited with 1' })).toBe(
      'Failed: exited with 1',
    );
    expect(statusLine(null)).toBe('No report yet');
  });

  it('still reads a Ready from a ke-connect that sends no line or kind', () => {
    expect(Schema.decodeUnknownSync(PluginStatus)({ _tag: 'Ready' })).toEqual({
      _tag: 'Ready',
    });
  });
});
