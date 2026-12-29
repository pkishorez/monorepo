import { LAYER, layer, place, talk, thing, words } from '../things/stage.ts';

const PLAIN = `
getUser:
  (id: number) => User`.trim();

const TYPE = `
getUser:
  (id: number) =>
    Effect<User, NotFound, Database>`.trim();

const PLAN = 'const plan = getUser(7)';

const AGAIN = `
const plan = getUser(7).pipe(
  Effect.retry({ times: 3 }),
)`.trim();

const IN_TIME = `
const plan = getUser(7).pipe(
  Effect.retry({ times: 3 }),
  Effect.timeout('1 second'),
)`.trim();

const given = (database: string) =>
  `
const ready = plan.pipe(
  Effect.provideService(
    Database,
    ${database},
  ),
)`.trim();

const RUN = 'Effect.runPromise(ready)';

const [LEFT, RIGHT] = [-4.1, 4.1];

export default talk(
  'What is an Effect?',
  ({ add, ask, tell, raise, send, code }) => {
    ask('What is\nan Effect?', 'A plain function');
    const getUser = add('getUser', place('getUser', 3.4), [0, 0, 0]);
    tell('Let us start with a plain function.', (on) => {
      getUser.rise({ at: on('plain') });
      code.write(PLAIN, { at: on('function') });
    });
    tell('You give it an ID.', (on) => {
      const id = raise(thing('7', 'clay'), '7', LEFT, on('you'));
      id.travelTo([0, 0, 0], { lasts: 1.2, lean: false });
      id.vanish({ lasts: 0.03 });
    });
    let user: ReturnType<typeof send> | undefined;
    tell('And you get back a user.', (on) => {
      user = send('User', [0, RIGHT], on('get'), { lasts: 1.4 });
    });

    ask('And if there\nis no user?', 'When it fails', (on) =>
      user?.placed.sink({ at: on('and') }),
    );
    let failed: ReturnType<typeof send> | undefined;
    tell('Then it throws an error.', (on) => {
      failed = send('NotFound', [0, RIGHT], on('throws'), {
        colour: 'red',
        lasts: 1.4,
      });
    });
    tell('But look at the type. It only says user.', (on) =>
      code.mark('User', { at: on('type') }),
    );
    tell('Nobody warned you.');

    ask('Can the type\nwarn me?', 'What an Effect says', (on) => {
      failed?.placed.sink({ at: on('can') });
      getUser.sink({ at: on('can') + 0.1 });
    });
    const say = (
      name: string,
      about: string,
      x: number,
      at: number,
      colour: 'blue' | 'red' | 'clay',
    ) => {
      const note = add(about, words(about, { colour: 'grey' }), [x, 1.6, 0]);
      note.appear({ at: at + 0.35 });
      return [raise(thing(name, colour, 3), name, x, at), note] as const;
    };
    const parts: ReturnType<typeof say>[] = [];
    tell('It can, with an Effect. It says what you get.', (on) => {
      code.write(TYPE, { at: on('effect') });
      code.mark('User', { at: on('what') });
      parts.push(say('User', 'you get', LEFT, on('what'), 'blue'));
    });
    tell('It says how it can fail.', (on) => {
      code.mark('NotFound', { at: on('how') });
      parts.push(say('NotFound', 'can fail', 0, on('how'), 'red'));
    });
    tell('And it says what it needs, like a database.', (on) => {
      code.mark('Database', { at: on('what') });
      parts.push(say('Database', 'needs', RIGHT, on('what'), 'clay'));
    });
    tell('Three things, and none of them is hidden.', (on) =>
      code.mark(['User', 'NotFound', 'Database'], { at: on('three') }),
    );

    ask('So when\ndoes it run?', 'Only a plan', (on) => {
      for (const [block, note] of parts) {
        block.sink({ at: on('so') });
        note.vanish({ at: on('so') });
      }
    });
    const plan = add('plan', place('Plan', 3.4), [0, 0, 0]);
    tell('Not yet. An Effect is only a plan.', (on) => {
      plan.rise({ at: on('plan') - 0.3 });
      code.write(PLAN, { at: on('effect') });
    });
    tell('Nothing happens, until you run it.');

    ask('Why is\nthat useful?', 'You can change a plan');
    // A layer comes up out of the floor and lifts what is there.
    const stack = [plan];
    const wrap = (name: string, at: number) => {
      const under = add(name, layer(name, 3.4), [0, -LAYER - 0.4, 0]);
      stack.unshift(under);
      for (const block of stack) {
        const { x, y, z } = block.at(at);
        block.travelTo([x, Math.max(0, y + LAYER), z], {
          at,
          lasts: 1,
          lean: false,
        });
      }
    };
    tell('Because you can still change it. Try three times.', (on) => {
      code.write(AGAIN, { at: on('try') });
      code.mark('Effect.retry({ times: 3 })');
      wrap('retry', on('try'));
    });
    tell('And give up after one second.', (on) => {
      code.write(IN_TIME, { at: on('give') });
      code.mark("Effect.timeout('1 second')");
      wrap('timeout', on('give'));
    });

    ask('And the\ndatabase?', 'What it needs');
    const hand = (name: string, at: number) => {
      const given = raise(thing(name, 'clay'), name, LEFT, at);
      given.travelTo([0, 0, 0], { lasts: 1.3, lean: false });
      given.vanish({ lasts: 0.03 });
    };
    tell('You hand it over last. In your tests, a fake one.', (on) => {
      code.write(given('fake'), { at: on('hand') });
      code.mark('fake', { at: on('fake') });
      hand('Fake', on('tests'));
    });
    tell('In your app, the real one.', (on) => {
      code.write(given('real'), { at: on('real') - 0.4 });
      code.mark('real');
      hand('Real', on('app'));
    });
    tell('The plan itself never changes.', (on) =>
      code.mark('plan', { at: on('plan') }),
    );

    ask('Can we run it now?', 'Run it');
    tell('Yes. Now nothing is missing.', (on) =>
      code.write(RUN, { at: on('now') }),
    );
    tell('And out comes your user.', (on) =>
      send('User', [0, RIGHT], on('out'), { lasts: 1.5 }),
    );

    ask('So, what is\nan Effect?', 'In short');
    tell(
      'A plan that tells you everything, before it starts.',
      (on) =>
        code.write('Effect<User, NotFound, Database>', { at: on('tells') }),
      1.2,
    );
  },
);
