import type { ShapeName } from '../../field/index.ts';
import { Chapter } from './chapter.tsx';

export type Story = {
  readonly shape: ShapeName;
  readonly label: string;
  readonly title: string;
  readonly body: string;
};

export const sideOf = (stop: number): 'left' | 'right' =>
  stop % 2 === 0 ? 'left' : 'right';

export function Idea({
  idea,
  index,
}: {
  readonly idea: Story;
  readonly index: number;
}) {
  return (
    <Chapter
      shape={idea.shape}
      side={sideOf(index)}
      number={index + 1}
      label={idea.label}
      id={`idea-${idea.shape}`}
      title={idea.title}
    >
      <p className="mt-3 text-pretty text-muted-foreground sm:mt-4 sm:text-lg">
        {idea.body.split('`').map((part, at) =>
          at % 2 === 1 ? (
            <code key={at} className="font-mono text-[0.9em] text-foreground">
              {part}
            </code>
          ) : (
            part
          ),
        )}
      </p>
    </Chapter>
  );
}
