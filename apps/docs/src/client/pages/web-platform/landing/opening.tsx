import { Router } from '@kestack/kabuki/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ArrowRightIcon } from 'lucide-react';
import { packageOf, router } from '../../../../shared/index.ts';
import { column } from '../../../components/index.ts';
import { shapeAt } from '../../../field/index.ts';
import { Hero } from './hero/hero.tsx';

/*
 * The first screen: what web-platform is, beside a small screen built
 * from its real components that every theme can repaint. Behind it the
 * field is only a faint dust, which gathers into the first idea as the
 * page scrolls.
 */

export function Opening() {
  const pkg = packageOf('web-platform');
  return (
    <section
      {...shapeAt('drift')}
      className="flex min-h-[calc(100svh-3.5rem)] flex-col justify-center"
    >
      <div
        className={`${column} grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-2 lg:gap-16 lg:py-24`}
      >
        <div className="space-y-6">
          <p className="font-mono text-xs text-muted-foreground">
            web-platform · {pkg.kind}
          </p>
          <h1 className="text-[2.25rem] leading-[1.05] font-semibold tracking-tight text-balance min-[400px]:text-[2.5rem] sm:text-6xl lg:text-[3.5rem] xl:text-6xl">
            {pkg.pitch}
          </h1>
          <p className="max-w-xl text-lg text-pretty text-muted-foreground">
            UI rebuilt from first principles: foundations, then components, then
            blocks, each made only from the layer under it. Sized for a mouse or
            a thumb, and right in every theme.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              render={
                <Router.Link to={router.WebPlatform.Doc({ slug: 'tokens' })} />
              }
            >
              See the tokens
              <ArrowRightIcon />
            </Button>
            <Button
              variant="ghost"
              render={
                <Router.Link to={router.WebPlatform.Doc({ slug: 'button' })} />
              }
            >
              Browse components
            </Button>
          </div>
        </div>
        <Hero />
      </div>
    </section>
  );
}
