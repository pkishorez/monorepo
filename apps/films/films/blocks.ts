import { ball, box, disc, film, onTopOf } from '@kestack/film-toolkit';
import card from './sounds/land-card.flac?url';
import tap from './sounds/land-wood-small.flac?url';
import wood from './sounds/land-wood.flac?url';
import click from './sounds/switch.flac?url';
import { ring as aRing } from './things/ring.ts';
import { server as aServer } from './things/server.ts';

export default film('Blocks', ({ add, camera, chapter, sound, together }) => {
  const cube = add('box', box({ colour: 'blue', sound: wood }), [-4.4, 0]);
  const one = add('ball', ball({ colour: 'red', sound: tap }), [-2.2, 0]);
  const plate = add('disc', disc({ wide: 1.8, tall: 0.5, sound: card }));
  const ring = add('ring', aRing, [2.4, 0]);
  const server = add('server', aServer(), [5.4, 0]);
  camera.open(cube, one, plate, ring, server);

  // Each one falls with the same gravity, and lands in its own way.
  chapter('Box');
  cube.drop();
  chapter('Ball');
  one.drop();
  chapter('Disc');
  plate.drop();
  chapter('Your own');
  together(() => {
    ring.drop(); // any three.js object
    server.drop(); // or a thing built from blocks
  });

  // What is landed on gives a little, without being told.
  chapter('Land on another');
  one.leapTo(onTopOf(plate));

  // What stands on another goes where it goes.
  chapter('Stack');
  plate.leapTo(onTopOf(cube));
  chapter('Carry');
  cube.travelTo([-1, 1]);
  cube.turnTo(-50);
  chapter('Press');
  sound(tap, cube.press({ by: 0.12 }).start, 0.15);

  chapter('Light up');
  sound(click, ring.glow().start);
});
