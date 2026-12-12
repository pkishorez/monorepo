import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  DownloadPiece,
  FRAME_CONNECT,
  FRAME_FAILED,
  FrameBoot,
  FrameRpc,
  HostRefused,
  HostState,
  noPhone,
  zeroInsets,
} from '../index.js';

describe('what the Hub and a framed app say to each other', () => {
  it('reads the two boot messages', () => {
    for (const boot of [
      { _tag: FRAME_CONNECT },
      { _tag: FRAME_FAILED, why: 'no bundle' },
    ])
      expect(Schema.decodeUnknownSync(FrameBoot)(boot)).toEqual(boot);
    expect(() =>
      Schema.decodeUnknownSync(FrameBoot)({ _tag: 'FrameOpening' }),
    ).toThrow();
  });

  it('reads HostState and binary download pieces', () => {
    const state = {
      insets: zeroInsets,
      offers: noPhone,
      downloads: [
        {
          id: 'c1:talk',
          state: 'done' as const,
          received: 12,
          total: 12,
          error: null,
        },
      ],
      links: [{ id: 'l1', url: 'https://a', at: 1 }],
    };
    expect(Schema.decodeUnknownSync(HostState)(state)).toEqual(state);

    const piece = Schema.decodeUnknownSync(DownloadPiece)({
      bytes: new Uint8Array([1, 2, 3]),
      eof: true,
    });
    expect(piece.bytes).toEqual(new Uint8Array([1, 2, 3]));
    expect(piece.eof).toBe(true);
  });

  it('defines the single one-way FrameRpc group', () => {
    expect([...FrameRpc.requests.keys()]).toEqual([
      'Watch',
      'Ready',
      'SetFills',
      'Feel',
      'Notify',
      'Download',
      'ReadDownload',
      'RemoveDownload',
      'TakeLink',
    ]);
    expect(new HostRefused({ why: 'no phone' })._tag).toBe('HostRefused');
  });
});
