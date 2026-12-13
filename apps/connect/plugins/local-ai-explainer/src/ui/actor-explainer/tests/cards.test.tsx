import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { create, retry } from '../../../actions.ts';
import { cards } from '../index.ts';
import { NewSeriesCard, RetryCard } from '../view/cards.tsx';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const drawn = (node: React.ReactNode) => {
  const root = document.createElement('div');
  document.body.append(root);
  act(() => createRoot(root).render(node));
  return root.textContent ?? '';
};

afterEach(() => {
  document.body.innerHTML = '';
});

const cardFor = (name: string) => cards.find((card) => card.action === name)!;

it('shows a proposed series as the agent filled it, and says gemini is paid', () => {
  const card = cardFor(create.name);
  expect(card.risk).toBe('warning');
  const text = drawn(
    <NewSeriesCard
      input={{ ...create.example!, voice: 'gemini', model: '' }}
    />,
  );
  expect(text).toContain('How HTTPS keeps a connection private');
  expect(text).toContain('Claude Code · its default model');
  expect(text).toContain('Paid, through OpenRouter');
  expect(text).toContain('3 lessons, about 2 minutes each');
  expect(text).toContain('A web developer who has never looked inside TLS');
  expect(text).toContain('Calm whiteboard diagrams');
});

it('names the length by topic when the agent gave no direction', () => {
  const { direction: _, ...plain } = create.example!;
  const text = drawn(<NewSeriesCard input={plain} />);
  expect(text).toContain('As many lessons as the topic needs');
  expect(text).toContain('Kokoro, free on this Computer');
  expect(text).not.toContain('Music');
});

it('shows the series a retry resumes, and where it stopped', () => {
  const card = cardFor(retry.name);
  expect(card.load).toBeDefined();
  expect(
    drawn(
      <RetryCard
        data={{ topic: 'How tides work', progress: 'Lesson 2 failed' }}
      />,
    ),
  ).toContain('Stopped: Lesson 2 failed');
  expect(drawn(<RetryCard data={null} />)).toContain('no series with that id');
});
