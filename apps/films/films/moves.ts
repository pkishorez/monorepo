import { ball, box, film, onTopOf } from '@kestack/film-toolkit';
import tap from './sounds/land-wood-small.flac?url';
import wood from './sounds/land-wood.flac?url';

export default film('Moves', ({ add, camera, chapter }) => {
  const step = add('step', box({ size: [3, 1.2, 2.4] }), [3.4, 0]);
  const size = [1.5, 1.5, 1.5] as const;
  const cube = add(
    'box',
    box({ size, colour: 'blue', sound: wood }),
    [-3.6, 0],
  );
  const one = add('ball', ball({ colour: 'red', sound: tap }), [-1.2, 0]);
  camera.open(cube, step);

  chapter('drop');
  cube.drop(); // faster and faster, then it lands
  one.drop(); // the same fall; a ball bounces a little

  chapter('leapTo');
  one.leapTo([0.8, 0]); // sinks and leans back, then one throw

  chapter('leapTo, on top');
  one.leapTo(onTopOf(step)); // as high as the edge needs

  chapter('travelTo');
  cube.travelTo([0.2, 0]); // slow in, slow out; its top lags a little

  chapter('turnTo');
  cube.turnTo(90);

  chapter('press');
  step.press(); // what stands on it goes down with it

  chapter('glow');
  one.glow();
  one.glow(0);

  chapter('leave');
  one.leave();
  cube.leave();
});
