import { Redacted } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { ComputerPage } from '../index.ts';
import { type ComputerPage as Page, pageOf } from '../logic/shared/index.ts';

const story = Story.for(ComputerPage);

type Seen = Instance<typeof ComputerPage>;

type Ready = Extract<Page, { readonly _tag: 'Ready' }>;

const MACBOOK = 'Ada-MacBook';

const PENDING = { value: { _tag: 'Pending' } } as const;

const shown = ({ model, props, data }: Seen) =>
  props === undefined
    ? null
    : pageOf({
        model,
        props,
        data: {
          providers: data?.providers ?? PENDING,
          models: data?.models ?? PENDING,
          keys: data?.keys ?? PENDING,
        },
      });

const is = (tag: Page['_tag']) => (seen: Seen) => shown(seen)?._tag === tag;

const ready = (check: (page: Ready) => boolean) => (seen: Seen) => {
  const page = shown(seen);
  return page?._tag === 'Ready' && check(page);
};

const agentOn = (provider: string, on: boolean) => (page: Ready) =>
  page.agents?.find((row) => row.provider === provider)?.on === on;

const modelTitles = (page: Ready) =>
  (page.models ?? []).map(({ title }) => title).join();

const agents = (control: string, payload: Record<string, unknown>) =>
  Story.control('agents', control, payload);

const SONNET = {
  provider: 'claude',
  model: 'claude-sonnet-4-5',
  effort: 'medium',
} as const;

const QWEN = {
  provider: 'opencode',
  model: 'openrouter/qwen/qwen3-coder',
} as const;

export const stories = [
  story('shows its agents, models and keys', {
    expect: ready(
      (page) =>
        page.agents?.length === 4 &&
        modelTitles(page) === 'Sonnet 4.5,Qwen3 Coder' &&
        page.keys?.[0]?.caption === '•••• 9f2c · Works' &&
        page.agents?.find((row) => row.provider === 'codex')?.standing ===
          'signedOut' &&
        page.agents?.find((row) => row.provider === 'antigravity')?.standing ===
          'missing' &&
        page.agents?.find((row) => row.provider === 'codex')?.hint?.command ===
          'codex login' &&
        page.agents?.find((row) => row.provider === 'antigravity')?.hint
          ?.command === null,
    ),
    next: [
      story('turns Claude Code off, which takes Sonnet off the list', {
        steps: [
          story.send({ _tag: 'AgentTurned', provider: 'claude', on: false }),
        ],
        expect: ready(
          (page) =>
            agentOn('claude', false)(page) &&
            modelTitles(page) === 'Qwen3 Coder' &&
            !page.checking,
        ),
        next: [
          story('turns it on again', {
            steps: [
              story.send({ _tag: 'AgentTurned', provider: 'claude', on: true }),
            ],
            expect: ready(
              (page) => modelTitles(page) === 'Sonnet 4.5,Qwen3 Coder',
            ),
          }),
        ],
      }),
      story('adds Opus at the end', {
        steps: [
          story.send({
            _tag: 'ModelAdded',
            model: {
              provider: 'claude',
              model: 'claude-opus-4-1',
              effort: 'medium',
            },
          }),
        ],
        expect: ready(
          (page) =>
            modelTitles(page) === 'Sonnet 4.5,Qwen3 Coder,Opus 4.1' &&
            page.options.length === 0,
        ),
      }),
      story('puts Qwen3 Coder first', {
        steps: [story.send({ _tag: 'ModelsSorted', models: [QWEN, SONNET] })],
        expect: ready((page) => modelTitles(page) === 'Qwen3 Coder,Sonnet 4.5'),
      }),
      story('gives Sonnet high effort, and offers only its own efforts', {
        steps: [
          story.send({ _tag: 'ModelEffortSet', model: SONNET, effort: 'high' }),
        ],
        expect: ready(
          (page) =>
            page.models?.[0]?.caption === 'Claude Code · High effort' &&
            page.models[0]!.efforts.filter(({ picked }) => picked)
              .map(({ effort }) => effort)
              .join() === 'high' &&
            page.models?.[1]?.efforts.length === 0,
        ),
      }),
      story('removes Sonnet', {
        steps: [story.send({ _tag: 'ModelRemoved', model: SONNET })],
        expect: ready((page) => modelTitles(page) === 'Qwen3 Coder'),
      }),
      story('replaces the OpenRouter key', {
        steps: [
          story.send({
            _tag: 'KeySaved',
            name: 'openrouter',
            value: Redacted.make('sk-or-v1-new-7b1d'),
          }),
        ],
        expect: ready(
          (page) => page.keys?.[0]?.caption === '•••• 7b1d · Not checked yet',
        ),
      }),
      story('removes the OpenRouter key', {
        steps: [story.send({ _tag: 'KeyRemoved', name: 'openrouter' })],
        expect: ready((page) => page.keys?.length === 0),
      }),
      story('signs Codex in there, then checks again', {
        steps: [
          agents('SignsIn', {
            computer: MACBOOK,
            provider: 'codex',
            signedIn: true,
          }),
          story.send({ _tag: 'Retried' }),
        ],
        expect: ready((page) => page.found.join() === 'Codex'),
        next: [
          story('turns Codex on from the banner', {
            steps: [story.send({ _tag: 'FoundTurnedOn' })],
            expect: ready(
              (page) => page.found.length === 0 && agentOn('codex', true)(page),
            ),
          }),
        ],
      }),
      story('is told OpenRouter refused the key', {
        steps: [
          agents('ChecksKey', {
            computer: MACBOOK,
            name: 'openrouter',
            checked: 'bad',
          }),
          story.send({ _tag: 'Retried' }),
        ],
        expect: ready((page) => page.keys?.[0]?.checked === 'bad'),
      }),
      story('loses the Computer while turning Codex on', {
        steps: [
          agents('SetPace', { pace: 'failing' }),
          story.send({ _tag: 'AgentTurned', provider: 'codex', on: true }),
        ],
        expect: ready(
          (page) =>
            page.failed?.attempt === 'Couldn’t turn it on.' &&
            page.away !== null &&
            agentOn('codex', false)(page) &&
            page.agents?.length === 4,
        ),
        next: [
          story('reaches it again', {
            steps: [
              agents('SetPace', { pace: 'quick' }),
              story.send({ _tag: 'Retried' }),
            ],
            expect: ready((page) => page.away === null && page.failed === null),
          }),
        ],
      }),
    ],
  }),
];

export const firstRunStories = [
  story('offers to turn on the agents it found signed in', {
    expect: ready(
      (page) =>
        page.found.join() === 'Claude Code,OpenCode' &&
        page.models?.length === 0,
    ),
    next: [
      story('turns them on', {
        steps: [story.send({ _tag: 'FoundTurnedOn' })],
        expect: ready(
          (page) =>
            page.found.length === 0 &&
            agentOn('claude', true)(page) &&
            agentOn('opencode', true)(page),
        ),
      }),
      story('puts the offer away', {
        steps: [story.send({ _tag: 'FoundDismissed' })],
        expect: ready(
          (page) => page.found.length === 0 && agentOn('claude', false)(page),
        ),
      }),
    ],
  }),
];

export const tooOldStories = [
  story('asks to update ke-connect there', {
    expect: is('TooOld'),
    next: [
      story('updates it and checks again', {
        steps: [
          agents('InstallConnect', { computer: MACBOOK, connect: 'current' }),
          story.send({ _tag: 'Retried' }),
        ],
        expect: is('Ready'),
      }),
    ],
  }),
];

export const unreachableStories = [
  story('says it could not reach the Computer', {
    expect: is('Unreachable'),
    next: [
      story('reaches it on a retry', {
        steps: [
          agents('SetPace', { pace: 'quick' }),
          story.send({ _tag: 'Retried' }),
        ],
        expect: is('Ready'),
      }),
    ],
  }),
];

export const heldStories = [
  story('waits for the Computer to answer', {
    expect: ready(
      (page) =>
        page.agents === null && page.models === null && page.keys === null,
    ),
    next: [
      story('shows what it answered', {
        steps: [agents('SetPace', { pace: 'quick' })],
        expect: is('Ready'),
      }),
    ],
  }),
];

export const offlineStories = [
  story('says the Computer is offline', {
    expect: (seen) => {
      const page = shown(seen);
      return (
        page?._tag === 'Offline' ||
        (page?._tag === 'Ready' && page.away?.includes('offline') === true)
      );
    },
  }),
];
