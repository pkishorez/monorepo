import { View } from '@kestack/kabuki/react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Feature, TimerControls } from '../components/index.ts';

export const DeskIslandView = View.make(
  Pages.DeskIslandLive,
  ({ root, model, send }) => (
    <Feature
      title="Desk Island"
      subtitle="A timer over every app · desktop app only"
      support={model.support}
      doc={DOCS.deskIsland}
    >
      <div {...root}>
        <TimerControls
          usable={model.support?.level === 'ready'}
          title={model.title}
          duration={model.duration}
          running={model.running}
          failure={model.failure}
          tryNow="Switch to another app, or close this window: the island at the top of the screen keeps counting. Click it to come back here."
          onTitle={(title) => send({ _tag: 'TitleTyped', title })}
          onDuration={(duration) => send({ _tag: 'DurationPicked', duration })}
          onStart={() => send({ _tag: 'StartPressed' })}
          onEnd={() => send({ _tag: 'EndPressed' })}
        />
      </div>
    </Feature>
  ),
);
