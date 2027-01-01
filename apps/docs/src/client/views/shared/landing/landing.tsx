import type { Package } from '../packages/index.ts';
import type { Article } from './article.ts';
import { Next } from './next.tsx';
import { Opening } from './opening.tsx';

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
    <article className="mx-auto w-full max-w-[38rem] px-1 pt-8 pb-24 text-[1.0625rem] leading-[1.7] text-pretty text-foreground/85 @2xl/page:pt-16">
      <Opening
        name={name}
        title={article?.title ?? name}
        says={article?.says ?? about}
        minutes={article?.minutes}
        hasBigPicture={hasBigPicture}
      />
      {article && <article.Story />}
      <Next
        name={name}
        install={article?.install}
        hasBigPicture={hasBigPicture}
      />
    </article>
  );
}
