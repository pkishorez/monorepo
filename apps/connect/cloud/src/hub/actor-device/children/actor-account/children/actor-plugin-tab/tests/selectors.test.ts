import { describe, expect, it } from 'vitest';
import { closedOf, framedUrlOf, isOpen } from '../logic/shared/index.ts';
import type { Standing } from '../logic/shared/index.ts';

const tab = (standing: Standing) => ({
  props: { title: 'Video', standing, places: [] },
});

describe('a plugin tab', () => {
  it('opens its page while a Computer runs it', () => {
    expect(isOpen(tab('running'))).toBe(true);
    expect(closedOf(tab('running'))).toBeNull();
  });

  it('opens its page while every Computer is offline, so the page shows what it kept', () => {
    expect(isOpen(tab('offline'))).toBe(true);
    expect(closedOf(tab('offline'))).toBeNull();
  });

  it('says why while it is starting, failed or stopped', () => {
    for (const standing of ['starting', 'failed', 'stopped'] as const) {
      expect(isOpen(tab(standing))).toBe(false);
      expect(closedOf(tab(standing))?.headline).toContain('Video');
    }
  });

  it('keeps its page once shown while the app restarts or fails, and opens none before that', () => {
    const url = 'https://video-plugin.kishore.test/';
    for (const standing of ['starting', 'failed', 'stopped'] as const) {
      const props = tab(standing).props;
      expect(framedUrlOf({ props, state: { _tag: 'Shown', url } })).toBe(url);
      expect(
        framedUrlOf({ props, state: { _tag: 'Loading', url, heard: false } }),
      ).toBeNull();
    }
  });
});
