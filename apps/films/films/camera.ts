import { ball, box, film } from '@kestack/film-toolkit';

export default film('Camera', ({ add, camera, chapter, say }) => {
  const walls = [2.6, 1.3, 0, -1.3, -2.6].map((z, i) =>
    add(`wall ${i + 1}`, box({ size: [4.4, 1 + i * 0.6, 0.5] }), [0, z]),
  );
  const answer = add('ball', ball({ colour: 'amber' }), [3.6, 1.2]);
  camera.open(...walls, answer);

  // Each move of the camera has a reason. The voice says which.
  chapter('closer');
  say('Come closer, when something matters.');
  camera.closer();

  chapter('around');
  say('Go around it, to show how deep it is.');
  camera.around(44);

  chapter('above');
  say('Look from above, to show where things stand.');
  camera.above();

  chapter('focus');
  say('Focus on the one small thing.');
  camera.focus(answer, { share: 0.25 });

  chapter('follow');
  say('Follow it, when it moves.');
  const trip = answer.travelTo([3.6, 4], { lasts: 2.4 });
  camera.follow(answer, { at: trip.start, until: trip.end });

  chapter('show');
  say('And step back, to see it all.');
  camera.show([...walls, answer], { share: 0.75 });
});
