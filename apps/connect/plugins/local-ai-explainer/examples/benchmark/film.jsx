import React, { useLayoutEffect, useRef } from 'react';
import { Composition, registerRoot, useCurrentFrame } from 'remotion';
import { lengthOf, paint } from './timeline.mjs';
import draw from './drawing.mjs';
function Scene(props) {
  const ref = useRef(null),
    frame = useCurrentFrame();
  useLayoutEffect(() => {
    paint(draw, ref.current.getContext('2d'), props, frame);
  }, [frame, props]);
  return <canvas width={1280} height={720} ref={ref} />;
}
registerRoot(() => (
  <Composition
    id="Film"
    component={Scene}
    width={1280}
    height={720}
    fps={60}
    durationInFrames={60}
    calculateMetadata={({ props }) => ({
      fps: props.fps,
      durationInFrames: lengthOf(props),
    })}
  />
));
