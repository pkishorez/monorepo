import { shapeAt } from '../../field/index.ts';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ArrowRightIcon } from 'lucide-react';
import { packageOf } from '../../../../content/index.ts';
import { routes } from '../../../../routes.ts';
import { column } from '../../shared/index.ts';
import { Hero } from './hero/hero.tsx';

export function Opening() {
  const kabuki = packageOf('kabuki');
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
            kabuki · {kabuki.kind}
          </p>
          <h1 className="text-[2.25rem] leading-[1.05] font-semibold tracking-tight min-[400px]:text-[2.5rem] sm:text-6xl lg:text-[3.5rem] xl:text-6xl">
            <span className="whitespace-nowrap">The UI framework,</span>
            <br />
            <span className="whitespace-nowrap">built on Effect.</span>
          </h1>
          <p className="text-lg text-muted-foreground">
            {kabuki.pitch.split(/(?<=\.) /).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              render={
                <Router.Link to={routes.Kabuki.Doc({ slug: 'quick-start' })} />
              }
            >
              Quick start
              <ArrowRightIcon />
            </Button>
            <Button
              variant="ghost"
              render={
                <Router.Link to={routes.Kabuki.Doc({ slug: 'introduction' })} />
              }
            >
              Read the introduction
            </Button>
          </div>
        </div>
        <Hero />
      </div>
    </section>
  );
}
