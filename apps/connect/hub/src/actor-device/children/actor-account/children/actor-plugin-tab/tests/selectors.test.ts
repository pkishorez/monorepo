import { describe, expect, it } from 'vitest';
import {
  brokenOf,
  framedUrlOf,
  hasSettled,
  isOpen,
  messageOf,
} from '../logic/shared/index.ts';
import type { Standing } from '../logic/shared/index.ts';

const tab = (standing: Standing) => ({
  props: { title: 'Library', chat: null, standing, links: [], places: [] },
  state: { _tag: 'Finding' } as const,
});

describe('a plugin tab', () => {
  it('lets the phone take its launch screen away once its page drew or it has something to say, and not while it opens', () => {
    const at = (state: Parameters<typeof hasSettled>[0]['state']) =>
      hasSettled({ state });
    expect(at({ _tag: 'Finding' })).toBe(false);
    expect(at({ _tag: 'Installing' })).toBe(false);
    expect(at({ _tag: 'Loading', url: 'u', heard: true })).toBe(false);
    expect(at({ _tag: 'Shown', url: 'u' })).toBe(true);
    expect(at({ _tag: 'Failed', url: 'u', why: 'no' })).toBe(true);
    expect(at({ _tag: 'NotInstalled', why: 'no' })).toBe(true);
    expect(at({ _tag: 'Unreachable' })).toBe(true);
  });

  it('opens its page at the Chat that needs the User, as ?chat=<computer>:<chat>', () => {
    const shown = (url: string, chat: string | null) =>
      framedUrlOf({
        props: {
          title: 'Notes',
          chat,
          standing: 'running',
          links: [],
          places: [],
        },
        state: { _tag: 'Shown', url },
      });
    expect(shown('https://notes.test/', null)).toBe('https://notes.test/');
    expect(shown('https://notes.test/', 'ada-macbook:c1')).toBe(
      'https://notes.test/?chat=ada-macbook%3Ac1',
    );
    expect(shown('https://notes.test/?a=1#top', 'ada-macbook:c1')).toBe(
      'https://notes.test/?a=1&chat=ada-macbook%3Ac1#top',
    );
  });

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
      brokenOf({
        props: {
          title: 'Library',
          chat: null,
          standing: 'failed',
          links: [],
          places,
        },
      }),
    ).toEqual(['mac']);
    expect(
      messageOf({
        props: {
          title: 'Library',
          chat: null,
          standing: 'failed',
          links: [],
          places,
        },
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
