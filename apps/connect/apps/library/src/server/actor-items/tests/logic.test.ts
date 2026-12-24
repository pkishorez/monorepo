import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { TOOLS } from '../../rpc/library/contract/index.ts';
import type {
  Status,
  Step,
  Tool,
  VideoRow,
} from '../../rpc/library/contract/index.ts';
import { Items } from '../index.ts';
import { stepLane, turns } from '../shared/index.ts';

const row = (videoId: string, status?: Status): VideoRow => ({
  videoId,
  youtubeId: `youtube-${videoId}`,
  addedAt: `2026-12-24T09:00:0${videoId}.000Z`,
  settings: { shorten: 'Light', summary: true },
  title: null,
  channel: null,
  seconds: null,
  language: null,
  picture: null,
  original: null,
  transcript: null,
  cutsFound: false,
  short: null,
  summary: false,
  notes: 0,
  status: status ?? { _tag: 'Waiting', step: 'Describe' },
});

type Story = Steps<typeof Items>;

const story = (play: (s: Story) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Items), play)));

const opened = (s: Story, ...rows: ReadonlyArray<VideoRow>) =>
  s.resolve('recover', { _tag: 'Recovered', rows });

const checked = (s: Story, but: Partial<Record<Tool, 'Missing'>> = {}) => {
  for (const tool of TOOLS)
    s.resolve('check', tool, {
      _tag: 'ToolChecked',
      tool,
      state: but[tool] ?? 'Ready',
    });
  return s;
};

const needs = (s: Story, videoId: string, step: Step | null, working = false) =>
  s.childEmit('items', videoId, { _tag: 'Needed', step, working });

const withTurn = (s: Story) =>
  (s.children.items ?? [])
    .filter(({ props }) => props.turn)
    .map(({ key }) => key);

describe('Recovering', () => {
  it('keeps nothing of a video added before it has read its rows', () =>
    story((s) => {
      s.send({ _tag: 'Added', row: row('1') });
      expect(s.model.items).toEqual([]);
      s.expectRunning('recover');
    }));

  it('takes up every video, oldest first', () =>
    story((s) => {
      opened(s, row('2'), row('1'));
      expect(s.state).toEqual({ _tag: 'Open' });
      expect(s.children.items?.map(({ key }) => key)).toEqual(['1', '2']);
      expect(s.children.items?.[0]?.input.isKept).toBe(true);
    }));
});

describe('Open', () => {
  it('places a video added, and not the same one twice', () =>
    story((s) => {
      opened(s).send({ _tag: 'Added', row: row('1') });
      s.send({ _tag: 'Added', row: { ...row('2'), youtubeId: 'youtube-1' } });
      expect(s.children.items).toMatchObject([
        { key: '1', input: { isKept: false } },
      ]);
    }));

  it('forgets a video that is gone', () =>
    story((s) => {
      opened(s, row('1'), row('2')).childEmit('items', '1', { _tag: 'Gone' });
      expect(s.children.items?.map(({ key }) => key)).toEqual(['2']);
    }));

  it('gives no turn before it knows the programs are there', () =>
    story((s) => {
      opened(s, row('1'));
      expect(withTurn(s)).toEqual([]);
      expect(withTurn(checked(s))).toEqual(['1']);
    }));

  it('reads and downloads two at once, and does heavy work one at a time', () =>
    story((s) => {
      checked(opened(s, row('1'), row('2'), row('3'), row('4'), row('5')));
      expect(withTurn(s)).toEqual(['1', '2']);
      needs(s, '1', 'Download');
      needs(s, '2', 'Listen');
      needs(s, '3', 'Summarise');
      expect(withTurn(s)).toEqual(['1', '2', '4', '5']);
    }));

  it('leaves the turn with the video at work when an older one waits', () =>
    story((s) => {
      checked(opened(s, row('1'), row('2')));
      needs(s, '2', 'Listen', true);
      needs(s, '1', 'Listen');
      expect(withTurn(s)).toEqual(['2']);
      needs(s, '2', null);
      expect(withTurn(s)).toEqual(['1']);
    }));

  it('gives no turn to a video that failed or goes away', () =>
    story((s) => {
      checked(
        opened(
          s,
          row('1', { _tag: 'Failed', step: 'Describe', why: 'Private' }),
          row('2', { _tag: 'Deleting' }),
        ),
      );
      expect(withTurn(s)).toEqual([]);
    }));
});

describe('a program that is missing', () => {
  it('holds only the videos that need it, and is looked for again', () =>
    story((s) => {
      checked(opened(s, row('1'), row('2')), { 'Claude Code': 'Missing' });
      expect(s.running.map(({ name }) => name)).not.toContain('lookAgain');
      needs(s, '1', 'FindCuts');
      needs(s, '2', 'Cut');
      expect(withTurn(s)).toEqual(['2']);
      s.expectRunning('lookAgain', 'Claude Code');
      s.resolve('lookAgain', 'Claude Code', {
        _tag: 'ToolChecked',
        tool: 'Claude Code',
        state: 'Ready',
      });
      expect(withTurn(s)).toEqual(['1']);
    }));

  it('is known from the video that found it gone', () =>
    story((s) => {
      checked(opened(s, row('1')));
      needs(s, '1', 'Describe', true);
      s.childEmit('items', '1', {
        _tag: 'ToolLost',
        tool: 'yt-dlp',
        state: 'Missing',
      });
      expect(s.model.tools['yt-dlp']).toBe('Missing');
      expect(withTurn(s)).toEqual([]);
    }));

  it('stays signed out until it is asked to check again', () =>
    story((s) => {
      checked(opened(s, row('1')));
      needs(s, '1', 'FindCuts', true);
      s.childEmit('items', '1', {
        _tag: 'ToolLost',
        tool: 'Claude Code',
        state: 'SignedOut',
      });
      expect(withTurn(s)).toEqual([]);
      expect(s.running.map(({ name }) => name)).not.toContain('lookAgain');
      s.send({ _tag: 'ToolsAsked' });
      s.resolve('check', 'Claude Code', {
        _tag: 'ToolChecked',
        tool: 'Claude Code',
        state: 'Ready',
      });
      expect(withTurn(s)).toEqual(['1']);
    }));

  it('is checked at once when asked, and the ones that are there are not', () =>
    story((s) => {
      checked(opened(s), { ffmpeg: 'Missing' }).send({ _tag: 'ToolsAsked' });
      expect(s.model.tools.ffmpeg).toBe('Missing');
      expect(s.model.checking).toEqual(['ffmpeg']);
      s.expectRunning('check', 'ffmpeg');
    }));
});

describe('every Story', () => {
  const rules = {
    workers: {
      recover: [{ _tag: 'Recovered', rows: [row('1'), row('2')] }],
      check: (tool?: string) => [
        { _tag: 'ToolChecked', tool: tool as Tool, state: 'Ready' },
        { _tag: 'ToolChecked', tool: tool as Tool, state: 'Missing' },
      ],
    },
    messages: ({ items, tools }) => {
      const turned = turns(items, tools);
      return [
        { _tag: 'ToolsAsked' },
        ...items.flatMap(({ videoId, step, working }) => {
          const needed = (next: Step | null, works = false) =>
            ({
              _tag: 'ItemNeeded',
              videoId,
              step: next,
              working: works,
            }) as const;
          if (working)
            return [
              needed('Cut'),
              needed(null),
              {
                _tag: 'ItemLostTool',
                videoId,
                tool: 'ffmpeg',
                state: 'Missing',
              } as const,
              { _tag: 'ItemGone', videoId } as const,
            ];
          if (step === null) return [needed('Listen')];
          return turned.includes(videoId) ? [needed(step, true)] : [];
        }),
      ];
    },
    invariant: ({ model, children }) => {
      const heavy = (children.items ?? []).filter(({ key, props }) => {
        const step = model.items.find(({ videoId }) => videoId === key)?.step;
        return props.turn && step != null && stepLane(step) === 'Heavy';
      });
      expect(heavy.length).toBeLessThanOrEqual(1);
      for (const { videoId, working } of model.items)
        if (working)
          expect(
            children.items?.find(({ key }) => key === videoId)?.props.turn,
          ).toBe(true);
    },
  } satisfies Omit<ExploreOptions<typeof Items>, 'depth'>;

  it('gives heavy work to one video at a time, in every Story', () => {
    expect(Story.explore(Items, {}, { ...rules, depth: 40 }).closed).toBe(true);
  });
});
