import { motion } from 'motion/react';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { View } from '@kestack/kabuki/react';
import { Header } from '../shared/index.ts';
import { StdToolkit } from './actor.ts';
import { bigPicture } from './big-picture/index.ts';
import { Player, type Script, spoken } from '../shared/player/index.ts';
import { useNight } from './use-night.ts';

const plain = (text: string) =>
  spoken(text)
    .map((part) => part.text)
    .join('');

const byChapter = ({ chapters, lines }: Script) =>
  chapters.map(({ name, at }, i) => {
    const end = chapters[i + 1]?.at ?? Infinity;
    return {
      name,
      lines: lines.filter((line) => line.at >= at && line.at < end),
    };
  });

function Transcript({ script }: { readonly script: Script }) {
  return (
    <Collapsible className="mx-auto w-full max-w-[65ch] px-5 py-10">
      <CollapsibleTrigger>Read it instead</CollapsibleTrigger>
      <CollapsiblePanel keepMounted>
        <div className="flex flex-col gap-8 pt-6">
          {byChapter(script).map(({ name, lines }) => (
            <section key={name} className="flex flex-col gap-3">
              <h2 className="text-lede font-semibold">{name}</h2>
              {lines.map(({ id, who, text }) => (
                <p
                  key={id}
                  className={
                    who === 'asks'
                      ? 'pt-2 text-pretty text-muted-foreground'
                      : 'text-pretty'
                  }
                >
                  {plain(text)}
                </p>
              ))}
            </section>
          ))}
        </div>
      </CollapsiblePanel>
    </Collapsible>
  );
}

function StdToolkitPage() {
  const { night, style } = useNight();
  return (
    <motion.div
      style={style}
      className="calm min-h-svh bg-background text-foreground"
    >
      <main>
        <h1 className="sr-only">std-toolkit, the big picture</h1>
        <div className="flex min-h-svh flex-col pb-[max(env(safe-area-inset-bottom),--spacing(4))]">
          <Header className="shrink-0" />
          <Player
            film={bigPicture}
            about="The things an app saves, drawn as cards that move as they are talked about"
            night={night}
          />
        </div>
        <Transcript script={bigPicture.script} />
      </main>
    </motion.div>
  );
}

export default View.make(StdToolkit, () => <StdToolkitPage />);
