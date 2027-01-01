import type { Package } from '../packages/index.ts';
import type { Article } from './article.ts';
import { Opening } from './opening.tsx';
import { StartHere } from './start-here.tsx';

export function Landing({
  shown: { name, about },
  article,
  hasBigPicture,
}: {
  readonly shown: Package;
  readonly article: Article | undefined;
  readonly hasBigPicture: boolean;
}) {
  return (
    <article className="flex flex-col gap-20 pt-8 pb-16 @2xl/page:gap-24 @2xl/page:pt-14 @2xl/page:pb-24">
      <Opening
        name={name}
        title={article?.title ?? about}
        says={article?.says}
        minutes={article?.minutes}
        hasBigPicture={hasBigPicture}
      >
        {article && <article.Scene />}
      </Opening>
      {article && <article.Story />}
      <StartHere
        name={name}
        install={article?.install}
        hasBigPicture={hasBigPicture}
      />
    </article>
  );
}
