import { Field } from '../../field/index.ts';
import { Idea } from '../../shared/landing/index.ts';
import { Ending } from './ending.tsx';
import { Opening } from './opening.tsx';
import { IDEAS } from './story.ts';

export function Landing() {
  return (
    <>
      <Field follower={false} />
      <main className="relative z-[1]">
        <Opening />
        {IDEAS.map((idea, index) => (
          <Idea key={idea.shape} idea={idea} index={index} />
        ))}
        <Ending />
      </main>
    </>
  );
}
