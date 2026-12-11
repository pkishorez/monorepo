import { Field } from '../../field/index.ts';
import { Ending } from './ending.tsx';
import { Idea } from '../../shared/landing/index.ts';
import { Opening } from './opening.tsx';
import { PriorArt } from './prior-art.tsx';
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
        <PriorArt />
        <Ending />
      </main>
    </>
  );
}
