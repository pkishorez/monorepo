import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { CHAPTERS } from './chapters.ts';
import { Chapter } from './chapter.tsx';
import { Field } from '../field/index.ts';
import { Hero } from './hero.tsx';
import { Outro } from './outro.tsx';
import { Rail } from './rail.tsx';

function Home() {
  return (
    <>
      <Field follower />
      <main className="relative z-[1]">
        <Hero />
        {CHAPTERS.map((chapter) => (
          <Chapter key={chapter.shape} chapter={chapter} />
        ))}
        <Outro />
      </main>
      <Rail count={CHAPTERS.length + 2} />
    </>
  );
}

const HomeActor = Actor.define('Home', {}).build({});

export const HomeView = View.make(HomeActor, () => <Home />);
