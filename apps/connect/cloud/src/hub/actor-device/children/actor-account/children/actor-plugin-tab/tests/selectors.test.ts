import { describe, expect, it } from 'vitest';
import {
  brokenOf,
  framedUrlOf,
  isOpen,
  messageOf,
} from '../logic/shared/index.ts';
import type { Standing } from '../logic/shared/index.ts';

const tab = (standing: Standing) => ({
  props: { title: 'Library', standing, places: [] },
  state: { _tag: 'Finding' } as const,
});

describe('a plugin tab', () => {
  it('opens its page while a Computer runs it', () => {
    expect(isOpen(tab('running'))).toBe(true);
    expect(messageOf(tab('running'))).toBeNull();
  });

  it('opens its page while every Computer is offline, so the page shows what it kept', () => {
    expect(isOpen(tab('offline'))).toBe(true);
    expect(messageOf(tab('offline'))).toBeNull();
  });

  it('says why while it is starting, failed or stopped', () => {
    for (const standing of ['starting', 'failed', 'stopped'] as const) {
      expect(isOpen(tab(standing))).toBe(false);
      expect(messageOf(tab(standing))?.title).toContain('Library');
    }
  });

  it('reloads only on the online Computers where it isn’t working', () => {
    const place = (id: string, online: boolean, why: string | null) => ({
      id,
      computer: id,
      online,
      line: '',
      tone: 'failed' as const,
      why,
    });
    const places = [
      place('mac', true, 'Install yt-dlp.'),
      place('box', false, null),
      place('mini', true, null),
    ];
    expect(
      brokenOf({ props: { title: 'Library', standing: 'failed', places } }),
    ).toEqual(['mac']);
    expect(
      messageOf({
        props: { title: 'Library', standing: 'failed', places },
        state: { _tag: 'Finding' },
      }),
    ).toMatchObject({ text: 'On mac: Install yt-dlp.', offers: 'reload' });
  });

  it('says why its page didn’t open, and offers to try again', () => {
    expect(
      messageOf({
        props: tab('running').props,
        state: { _tag: 'Failed', url: 'x', why: 'No answer.' },
      }),
    ).toMatchObject({ title: 'Library didn’t open', offers: 'retry' });
  });

  it('keeps its page once shown while the app restarts or fails, and opens none before that', () => {
    const url = 'https://library-plugin.kishore.test/';
    for (const standing of ['starting', 'failed', 'stopped'] as const) {
      const props = tab(standing).props;
      expect(framedUrlOf({ props, state: { _tag: 'Shown', url } })).toBe(url);
      expect(
        framedUrlOf({ props, state: { _tag: 'Loading', url, heard: false } }),
      ).toBeNull();
    }
  });
});
