import { View } from '@kestack/kabuki/react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Feature, ICONS, TimerControls } from '../components/index.ts';

export const LiveActivityView = View.make(
  Pages.LiveActivityLive,
  ({ root, model, send }) => (
    <Feature
      title="Live Activity"
      subtitle="A timer in the Dynamic Island. iOS app only."
      icon={ICONS.LiveActivity}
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
          tryNow="Lock the phone or go Home: the Dynamic Island keeps counting. Tap it to come back."
          onTitle={(title) => send({ _tag: 'TitleTyped', title })}
          onDuration={(duration) => send({ _tag: 'DurationPicked', duration })}
          onStart={() => send({ _tag: 'StartPressed' })}
          onEnd={() => send({ _tag: 'EndPressed' })}
        />
      </div>
    </Feature>
  ),
);
