import { place, talk, words } from '../things/stage.ts';

const find = (...lines: readonly string[]) =>
  ["Rpc.make('Find', {", ...lines.map((line) => `  ${line},`), '})'].join('\n');

const ID = 'payload: { id: Schema.Number }';
const USER = 'success: User';
const MISSING = 'error: NotFound';

const LIST = `
Rpc.make('List', {
  success: User,
  stream: true,
})`.trim();

const GROUP = `
RpcGroup.make(
  Find,
  List,
  Remove,
)`.trim();

const RULE = `
const SignedIn =
  middleware<boolean>()('SignedIn')`.trim();

const ON_CALL = `
RpcGroup.make(
  Find,
  List,
  Remove.pipe(
    SignedIn.with(true),
  ),
)`.trim();

const ON_GROUP = `
SignedIn.with(true)(
  RpcGroup.make(
    Find,
    List,
    Remove,
  ),
)`.trim();

const NEAREST = `
SignedIn.with(true)(
  RpcGroup.make(
    Find,
    List.pipe(SignedIn.with(false)),
    Remove,
  ),
)`.trim();

const EVERY = 'SignedIn.with(true)';
const OPEN = 'List.pipe(SignedIn.with(false))';

const [CLIENT, SERVER] = [-4.1, 4.1];
const THERE = [CLIENT, SERVER] as const;
const BACK = [SERVER, CLIENT] as const;

export default talk(
  'What is RPC Toolkit?',
  ({ add, ask, tell, raise, pass, code }) => {
    let way: ReturnType<typeof add> | undefined;
    const over = (name: string, at: number) => {
      way?.vanish({ at: at - 0.2, lasts: 0.2 });
      way = add(name, words(name, { colour: 'grey', tall: 0.6 }), [0, 2.1, 0]);
      way.appear({ at });
    };

    ask('How does a page\nget its data?', 'Client and server');
    tell('It asks for it. The page is the client.', (on) =>
      raise(place('Client'), 'client', CLIENT, on('client') - 0.3),
    );
    tell('Whatever answers is the server.', (on) =>
      raise(place('Server'), 'server', SERVER, on('server') - 0.3),
    );
    tell('The client asks for user seven.', (on) =>
      pass('Find 7', THERE, on('asks')),
    );
    tell('And the server sends back Ada.', (on) =>
      pass('Ada', BACK, on('sends')),
    );

    ask('How do they know\nwhat to say?', 'The contract');
    tell('They share a contract. Here is one, for a call named Find.', (on) =>
      code.write(find(), { at: on('here') }),
    );
    tell('You send an ID.', (on) => {
      code.write(find(ID), { at: on('you') });
      code.mark(ID);
    });
    tell('You get back a user.', (on) => {
      code.write(find(ID, USER), { at: on('you') });
      code.mark(USER);
    });
    tell('Or you hear that nobody was found.', (on) => {
      code.write(find(ID, USER, MISSING), { at: on('or') });
      code.mark(MISSING);
      pass('NotFound', BACK, on('nobody'), { colour: 'red' });
    });
    tell('Both sides read the same contract. So nobody has to guess.', (on) =>
      code.mark(undefined, { at: on('both') }),
    );

    ask('What if there\nare many users?', 'Streams');
    tell('Then the answer is a stream. You ask once.', (on) => {
      code.write(LIST, { at: on('then') });
      code.mark('stream: true');
      pass('List', THERE, on('ask'), { lasts: 1.7 });
    });
    tell(
      'And they come back one by one, as soon as each is ready.',
      (on) => {
        for (const name of ['Ada', 'Ben', 'Cleo'])
          pass(name, BACK, on('come'), { lasts: 1.5 });
      },
      0.8,
    );

    ask('Does it have\nto be HTTP?', 'The protocol');
    tell('No. The contract only says what is said.', (on) =>
      code.write(find(ID, USER, MISSING), { at: on('contract') }),
    );
    tell('How it travels is the protocol.', (on) => {
      over('HTTP', on('protocol'));
      pass('Find 7', THERE, on('protocol') + 0.3);
    });
    tell('It can be a WebSocket, or a worker.', (on) => {
      over('WebSocket', on('websocket'));
      over('Worker', on('worker'));
    });
    tell('The contract stays the same.', (on) =>
      way?.vanish({ at: on('same') + 0.6 }),
    );

    ask('So what does\nRPC Toolkit add?', 'Rules');
    tell('Rules. Say our app can also remove users.', (on) => {
      code.write(GROUP, { at: on('say') });
      code.mark('Remove');
    });
    tell('Right now, anybody can do that.', (on) =>
      pass('Remove', THERE, on('anybody')),
    );
    tell('So we write a rule, called Signed In.', (on) =>
      code.write(RULE, { at: on('rule') }),
    );
    tell('And we put it on Remove.', (on) => {
      code.write(ON_CALL, { at: on('put') });
      code.mark(['Remove', EVERY]);
    });
    tell('Now a guest who tries it is turned away.', (on) => {
      pass('Remove', THERE, on('guest'), { lasts: 1.7 });
      pass('Denied', BACK, 0, { colour: 'red', lasts: 1.9 });
    });

    ask('Do I repeat that\non every call?', 'One rule for all');
    tell('No. Put it around the whole group.', (on) => {
      code.write(ON_GROUP, { at: on('put') });
      code.mark(EVERY);
    });
    tell('Every call inside follows it.', (on) =>
      code.mark([EVERY, 'Find', 'List', 'Remove'], { at: on('every') }),
    );

    ask('What if one call\nshould be open?', 'The nearest rule wins');
    tell('Then you say so, right on that call.', (on) => {
      code.write(NEAREST, { at: on('say') });
      code.mark(OPEN);
    });
    tell('The nearest rule wins. So a guest can see the list.', (on) => {
      pass('List', THERE, on('guest'), { lasts: 1.7 });
      pass('Ada', BACK, 0, { lasts: 1.7 });
    });
    tell('But still cannot remove anybody.', (on) => {
      code.mark([EVERY, 'Remove'], { at: on('cannot') });
      pass('Remove', THERE, on('cannot'), { lasts: 1.7 });
      pass('Denied', BACK, 0, { colour: 'red', lasts: 1.9 });
    });

    ask('So it is all\nin one place?', 'In short');
    tell('Yes. One contract.', (on) => code.mark(undefined, { at: on('one') }));
    tell('What you can ask, what comes back, and who may ask.', undefined, 1);
  },
);
