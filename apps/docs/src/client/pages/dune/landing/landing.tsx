import { THEME } from '../theme/index.ts';
import { Api } from './api.tsx';
import { Banner } from './banner.tsx';
import { Ending } from './ending.tsx';
import { Hero } from './hero.tsx';
import { How } from './how.tsx';
import { Light } from './light.tsx';

/*
 * dune's landing page, dark, as the lighting looks best, and every part of
 * it drawn through dune: what it is beside a real app, how it works, the
 * one light and what moves it, its API, and where to go next. In a browser
 * that can't, a bar says so and the page is plain HTML, which works all
 * the same.
 */

export function Landing() {
  return (
    <div
      style={THEME}
      className="dark bg-(--dn-page) text-(--dn-text-2) antialiased"
    >
      <Banner />
      <main>
        <Hero />
        <How />
        <Light />
        <Api />
        <Ending />
      </main>
    </div>
  );
}
