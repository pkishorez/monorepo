import { View } from '@kestack/kabuki/react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Feature, TimerControls } from '../components/index.ts';

export const LiveActivityView = View.make(
  Pages.LiveActivityLive,
  ({ root, model, send }) => (
    <Feature
      title="Live Activity"
      subtitle="A timer in the Dynamic Island · iOS app only"
      support={model.support}
      doc={DOCS.liveActivity}
    >
      <div {...root}>
        <TimerControls
          usable={model.support?.level === 'ready'}
          title={model.title}
          duration={model.duration}
          running={model.running}
          failure={model.failure}
          tryNow="Go to the Home Screen, or lock the phone: the Dynamic Island and the Lock Screen keep counting, even with Hybrid closed. Tap it to come back here."
          onTitle={(title) => send({ _tag: 'TitleTyped', title })}
          onDuration={(duration) => send({ _tag: 'DurationPicked', duration })}
          onStart={() => send({ _tag: 'StartPressed' })}
          onEnd={() => send({ _tag: 'EndPressed' })}
        />
      </div>
    </Feature>
  ),
);
