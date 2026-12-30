import { Schema } from 'effect';
import { CloudUi } from '@kestack/connect-cloud-ui';
import { Locator, Scene } from '@kestack/kabuki/fake';
import type { Computer } from '../../fakes/index.ts';

export const scene = Scene.for(CloudUi);

export const { text } = Locator;

export const button = (name: string) => Locator.role('button', { name });

export const press = (name: string) => scene.click(button(name));

export const pressText = (words: string) => scene.click(text(words));

export const choose = (name: string) =>
  scene.click(Locator.role('menuitem', { name }));

export const adds = (
  app: 'Todos' | 'Notes',
  computer: Computer = 'Ada-MacBook',
) => [press(`Add an App to ${computer}`), press(`Add ${app}`)];

export const starts = (prompt: string) => [
  scene.type(Locator.label('Ask the Assistant'), prompt),
  press('Start a chat'),
];

export const says = (prompt: string) => [
  scene.type(Locator.label('Reply'), prompt),
  press('Send reply'),
];

export const checksForUpdates = [
  press('Computers'),
  press('Connect'),
  press('Check for updates'),
];

export const updates = (
  app: 'Todos' | 'Notes',
  computer: Computer = 'Ada-MacBook',
) => [press(`${app} on ${computer}`), press('Update')];

export const ada = { email: 'ada@kestack.test', name: 'Ada' };

export const grace = { email: 'grace@kestack.test', name: 'Grace' };

export const signIn = {
  answer: (who: typeof ada) => Scene.control('Sign-in', 'Answer', who),
  cancel: Scene.control('Sign-in', 'Cancel', {}),
  goesAway: Scene.control('Sign-in', 'GoAway', {}),
  comesBack: Scene.control('Sign-in', 'ComeBack', {}),
  already: (who: typeof ada) =>
    Scene.control('Sign-in', 'AlreadySignedIn', who),
};

const inCloud = (control: string) => Scene.control('Cloud', control, {});

export const cloud = {
  goesAway: inCloud('GoAway'),
  comesBack: inCloud('ComeBack'),
  slowsDown: inCloud('SlowDown'),
  speedsUp: inCloud('SpeedUp'),
  publishesTodos: inCloud('PublishTodos'),
  publishesNotes: inCloud('PublishNotes'),
  publishesConnect: inCloud('PublishConnect'),
  publishesBrokenConnect: inCloud('PublishBrokenConnect'),
};

const onComputer = (control: string) => (computer: Computer) =>
  Scene.control('Computers', control, { computer });

const onAgent = (control: string) => (computer: Computer, home: string) =>
  Scene.control('Computers', control, { computer, home });

export const computers = {
  signIn: (computer: Computer) =>
    Scene.control('Computers', 'SignIn', { computer, email: ada.email }),
  goOffline: onComputer('GoOffline'),
  comeBack: onComputer('ComeBack'),
  slowDown: onComputer('SlowDown'),
  speedUp: onComputer('SpeedUp'),
  holdDownloads: onComputer('HoldDownloads'),
  damageDownloads: onComputer('DamageDownloads'),
  letDownloadsArrive: onComputer('LetDownloadsArrive'),
  changeCode: onComputer('ChangeCode'),
  breakBuilds: onComputer('BreakBuilds'),
  fixBuilds: onComputer('FixBuilds'),
  holdBuilds: onComputer('HoldBuilds'),
  letBuildsEnd: onComputer('LetBuildsEnd'),
  holdAgents: onComputer('HoldAgents'),
  letAgentsSay: onComputer('LetAgentsSay'),
  holdStarts: onComputer('HoldStarts'),
  letStartsGo: onComputer('LetStartsGo'),
  holdReplies: onComputer('HoldReplies'),
  letRepliesGo: onComputer('LetRepliesGo'),
  askFirst: onComputer('AskFirst'),
  fillDisk: onComputer('FillDisk'),
  freeDisk: onComputer('FreeDisk'),
  sleepFor: (computer: Computer, days: number) =>
    Scene.control('Computers', 'SleepFor', { computer, days }),
  signOutOfAgent: onAgent('SignOutOfAgent'),
  uninstallAgent: onAgent('UninstallAgent'),
  breakAgent: onAgent('BreakAgent'),
  signInToAgent: (computer: Computer, home: string, account: string) =>
    Scene.control('Computers', 'SignInToAgent', {
      computer,
      home,
      account,
      plan: 'Max',
    }),
  crash: (computer: Computer, app: 'todos' | 'notes') =>
    Scene.control('Computers', 'CrashApp', { computer, app }),
};

const here = (control: string) => Scene.control('This device', control, {});

export const device = {
  goesOffline: here('GoOffline'),
  holdsDownloads: here('HoldDownloads'),
  letsDownloadsGo: here('LetDownloadsGo'),
  breaksDownloads: here('BreakDownloads'),
  mendsDownloads: here('MendDownloads'),
  fillsUp: here('FillUp'),
  makesRoom: here('MakeRoom'),
  refusesToDelete: here('RefuseToDelete'),
  pressesBack: here('PressBack'),
  pressesForward: here('PressForward'),
  opensLink: (address: string) =>
    Scene.control('This device', 'OpenLink', { address }),
};

const Device = Schema.Struct({
  keeps: Schema.Array(Schema.String),
  reloads: Schema.Int,
  address: Schema.String,
});

const Computers = Schema.Record(
  Schema.String,
  Schema.Struct({
    connectStarts: Schema.Finite,
    runs: Schema.Array(Schema.String),
  }),
);

export const deviceIn = (world: World) =>
  Schema.decodeUnknownSync(Device)(world['This device']);

export const isAt = (where: string | RegExp) => (_: unknown, world: World) => {
  const { address } = deviceIn(world);
  return typeof where === 'string' ? address === where : where.test(address);
};

export const filesIn = (world: World) =>
  deviceIn(world).keeps.filter((id) => id.includes('/file/')).length;

export const computerIn = (world: World, name: Computer) => {
  const found = Schema.decodeUnknownSync(Computers)(world['Computers'])[name];
  if (found === undefined) throw new Error(`No Computer is named ${name}`);
  return found;
};

export type World = { readonly [fake: string]: unknown };
