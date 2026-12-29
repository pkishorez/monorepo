import { ball, film, page } from '@kestack/film-toolkit';
import tap from './sounds/land-wood-small.flac?url';
import wood from './sounds/land-wood-big.flac?url';
import html from './web-page.html?raw';

export default film('Web page', ({ add, say, camera }) => {
  // Any HTML and CSS. Its CSS animations follow the film, so they scrub too.
  const app = add(
    'page',
    page({
      html,
      width: 800,
      height: 500,
      wide: 7,
      sound: wood,
      frame: (element, t) => {
        const orders = element.querySelector('output');
        if (orders)
          orders.textContent = String(Math.min(248, Math.floor(t * 40)));
      },
    }),
  );
  const alert = add('ball', ball({ colour: 'red', sound: tap }), [5.2, 1.6]);
  camera.open(app, alert);

  app.drop();
  say('This is a real web page, standing in the scene.');
  camera.around(-16);
  say('It takes light and moves like everything else.');
  app.turnTo(-24);
  camera.around(16);
  alert.drop();
});
