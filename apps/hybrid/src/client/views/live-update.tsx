import { View } from '@kestack/kabuki/react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Feature, ICONS, TimerControls } from '../components/index.ts';

export const LiveUpdateView = View.make(
  Pages.LiveUpdateLive,
  ({ root, model, send }) => {
    const level = model.support?.level;
    return (
      <Feature
        title="Live Update"
        subtitle="A timer Android counts down. Android app only."
        icon={ICONS.LiveUpdate}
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
            tryNow="Go Home or swipe Hybrid away: the status bar keeps counting. Tap it to come back."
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
