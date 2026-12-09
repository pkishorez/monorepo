import { View } from '@kestack/kabuki/react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Feature, TimerControls } from '../components/index.ts';

export const LiveUpdateView = View.make(
  Pages.LiveUpdateLive,
  ({ root, model, send }) => {
    const level = model.support?.level;
    return (
      <Feature
        title="Live Update"
        subtitle="A timer Android counts down · Android app only"
        support={model.support}
        doc={DOCS.liveUpdate}
      >
        <div {...root}>
          <TimerControls
            usable={level === 'ready' || level === 'permission'}
            title={model.title}
            duration={model.duration}
            running={model.running}
            failure={model.failure}
            tryNow="Go to the Home Screen, or swipe Hybrid away: the status bar and the notification keep counting. Tap it to come back here."
            onTitle={(title) => send({ _tag: 'TitleTyped', title })}
            onDuration={(duration) =>
              send({ _tag: 'DurationPicked', duration })
            }
            onStart={() => send({ _tag: 'StartPressed' })}
            onEnd={() => send({ _tag: 'EndPressed' })}
          />
        </div>
      </Feature>
    );
  },
);
