import { THEME } from './shared/theme/index.ts';
import { Api } from './api.tsx';
import { Banner } from './banner.tsx';
import { Ending } from './ending.tsx';
import { Hero } from './hero.tsx';
import { How } from './how.tsx';
import { Light } from './light.tsx';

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
