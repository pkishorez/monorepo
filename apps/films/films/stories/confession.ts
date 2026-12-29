import { code, darkTheme } from '@kestack/film-toolkit';
import { painted, story } from './kit.ts';

const TYPE = 'getUser\n  => User';
const EMPTY = 'getUser\n  => ?';
const EFFECT = `
getUser
  => Effect<
       User,
       NotFound
     >`.trim();

export default story(
  'A confession',
  {
    voice: 'am_onyx',
    onWall: true,
    shot: { y: 3, wide: 9.4 },
    theme: painted(darkTheme, {
      back: '#0b0b0c',
      ground: '#0d0d0e',
      codeText: '#f4f4f5',
      codeName: '#f4f4f5',
      codeQuiet: '#77777e',
      codeKeyword: '#77777e',
      codeString: '#f4f4f5',
      codeValue: '#f4f4f5',
    }),
  },
  ({ add, camera, tell, rest }) => {
    const text = add(
      'code',
      code({ lines: 5, columns: 17, size: 0.78, dim: 0.16, bare: true }),
    );
    camera.pose((t) => ({ y: 3.6 - 0.02 * t, wide: 9.8 - 0.05 * t }));
    text.write('getUser', { at: 0.2 });
    tell('Hello. I am a function.', undefined, 0.4);
    tell(
      'I told you I always give you a user.',
      (on) => text.write(TYPE, { at: on('always') }),
      0.6,
    );
    tell('I lied.', undefined, 0.8);
    tell(
      'Sometimes there is no user, and I just blow up.',
      (on) => text.write(EMPTY, { at: on('no') }),
      0.6,
    );
    tell(
      'I am an Effect now. I tell you everything.',
      (on) => text.write(EFFECT, { at: on('effect') }),
      0.3,
    );
    tell('What you get.', (on) => text.mark('User', { at: on('what') }), 0.3);
    tell('And what can go wrong.', (on) =>
      text.mark('NotFound', { at: on('wrong') - 0.3 }),
    );
    rest(1.2);
  },
);
