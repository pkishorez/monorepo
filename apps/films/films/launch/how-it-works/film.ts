import { laptop, phone, words } from '../heaven.ts';
import { launch, settling, smooth } from '../kit.ts';
import dHome from '../screens/d-home.png';
import dTerminal from '../screens/d-terminal.mp4';
import dTick from '../screens/d-tick.mp4';
import pAway from '../screens/p-away.mp4';
import pBack from '../screens/p-back.mp4';
import pHome from '../screens/p-home.png';
import pOpenTodos from '../screens/p-open-todos.mp4';
import pTick from '../screens/p-tick.mp4';
import pTwo from '../screens/p-two.mp4';
import music from '../../sounds/how-it-works-score.m4a?url';
import { files } from './desk.ts';
import dTodos from './d-todos-all.png';
import desktop from './desktop.png';
import { lamplight, nameLabel } from './label.ts';
import { HOME, STUDIO } from './land.ts';
import { type Hour, lightAt } from './light.ts';
import { country, home, studio } from './town.ts';
import { DESK, held, label, LAPTOP, seenAt, shot, through } from './view.ts';

/** How much of the picture's height one unit of a device takes: the phone stands 0.72 high, the laptop is 0.47 wide. */
const PHONE = 0.72 / 4.03;
const BIG = (0.47 * 16) / 9 / 6.3;

let hours: readonly Hour[] = [{ at: 0, look: 'day' }];

export default launch(
  'How Connect works',
  ({ add, camera, chapter, rest, sound, tell }) => {
    sound(music, 0, 0.42);
    chapter('Your computer');
    rest(0.7);
    let filesShow = 0;
    let programsShow = 0;
    tell('Your work is on this computer. Your files. Your programs.', (on) => {
      filesShow = on('files') - 0.15;
      programsShow = on('programs') - 0.15;
    });
    rest(0.7);
    const away = tell("But you're not always here.");
    rest(0.6);

    chapter("Somebody else's servers");
    let appsLeave = 0;
    let dataLeaves = 0;
    const rented = tell(
      "So we put our apps on somebody else's servers. And our data went with them.",
      (on) => {
        appsLeave = on('apps');
        dataLeaves = on('data') - 0.1;
      },
    );
    rest(1.5);

    chapter('The other way round');
    let back = 0;
    const turns = tell('Connect does it the other way round.', (on) => {
      back = on('other') - 0.9;
    });
    rest(1.5);
    let types = 0;
    tell('Run one small command on your own computer.', (on) => {
      types = on('command') - 0.6;
    });
    rest(1.7);
    let here = 0;
    const apps = tell('Now your apps run right here.', (on) => {
      here = on('apps') - 0.3;
    });
    rest(1.3);

    chapter('Any screen');
    const leaves = apps.end + 0.1;
    const arrives = leaves + 6.2;
    const any = tell(
      'And open on any screen you have. In a browser, with nothing to install.',
    );
    rest(2.6);
    let tick = 0;
    const same = tell(
      'Tick it on the phone, and the computer has it, the same second.',
      (on) => {
        tick = on('Tick') + 0.25;
      },
    );
    rest(1.3);

    chapter('Another computer');
    let named = 0;
    let studioOn = 0;
    const another = tell(
      'Have another computer, across the city? Run it there, too.',
      (on) => {
        named = on('computer');
        studioOn = on('there');
      },
    );
    rest(1.2);
    let both = 0;
    tell(
      'Both show up in one app. See everything together, or one computer at a time.',
      (on) => {
        // In the recording a finger takes Studio Mac at 1.5 s.
        both = on('one', 2) - 1.5;
      },
    );
    rest(1.9);

    chapter('Offline');
    let off = 0;
    tell('Now one of them goes offline.', (on) => {
      off = on('offline');
    });
    rest(0.9);
    tell("What you've already opened is still on your phone.");
    rest(1.1);
    let online2 = 0;
    let catches = 0;
    const again = tell(
      'It comes back, and your phone catches up, by itself.',
      (on) => {
        online2 = on('back');
        catches = on('catches') + 0.1;
      },
    );
    rest(1.4);

    chapter('Connect');
    const yours = tell('Your computers. Your data. On every screen.');
    rest(1);
    const name = tell('This is Connect.');
    // The name stays.
    add('end', words('.', 0.1), [0, -9]).rise({
      at: name.end + 1.35,
      lasts: 0.3,
    });

    // The light of one long day.
    hours = [
      { at: 0, look: 'day' },
      { at: away.start - 0.6, look: 'day' },
      { at: rented.start + 1.6, look: 'grey' },
      { at: back + 0.4, look: 'grey' },
      { at: turns.end + 1.4, look: 'day' },
      { at: leaves, look: 'day' },
      { at: arrives, look: 'town' },
      { at: same.end, look: 'town' },
      { at: another.end + 1, look: 'golden' },
      { at: again.end, look: 'golden' },
      { at: yours.end, look: 'evening' },
    ];

    // The town, with its two computers. Lamps say that a computer is on.
    const homeLit = through([
      [arrives - 1.5, 0],
      [arrives, 0.7],
      [yours.start, 0.7],
      [yours.end, 1],
    ]);
    const studioLit = through([
      [studioOn - 0.2, 0], [studioOn + 0.6, 1], [off - 0.1, 1], [off + 0.35, 0], [online2, 0], [online2 + 0.7, 1],
    ]); // prettier-ignore
    const homeDims = through([
      [away.start, 0], [rented.start + 1.6, -0.3], [back + 0.4, -0.3], [turns.end + 1.4, 0],
      [both + 1.5, 0], [both + 2, -0.55], [both + 3.6, -0.55], [both + 4.1, 0],
    ]); // prettier-ignore
    const studioDims = through([
      [off - 0.1, 0],
      [off + 0.35, -0.6],
      [online2, -0.6],
      [online2 + 0.7, 0],
    ]);
    const evening = through([
      [another.start, 0],
      [another.end + 1, 0.55],
      [yours.start, 0.55],
      [yours.end, 1],
    ]);
    add('country', country(evening));
    add(
      'home',
      home((t) => evening(t) * homeLit(t) * (1 + homeDims(t)), homeDims),
      [HOME.x, HOME.y, HOME.z],
    );
    add('studio', studio(studioLit, studioDims), [
      STUDIO.x,
      STUDIO.y,
      STUDIO.z,
    ]);
    add('home light', lamplight(1)).pose((t) => ({
      x: HOME.x, y: HOME.y + 0.42, z: HOME.z + 0.1, glow: 0.75 * homeLit(t) * (1 + homeDims(t)),
    })); // prettier-ignore
    add('studio light', lamplight(1)).pose((t) => ({
      x: STUDIO.x, y: STUDIO.y + 0.65, z: STUDIO.z + 0.1, glow: 0.95 * studioLit(t),
    })); // prettier-ignore

    // The laptop on the desk, and what is on it.
    const screen = through([
      [away.end, 1], [rented.end + 0.6, 0.5], [back + 0.8, 0.5], [turns.end + 0.6, 1],
    ]); // prettier-ignore
    const onDesk = () => ({ ...DESK, scale: LAPTOP });
    add(
      'laptop',
      laptop({
        takes: [
          { url: desktop, at: 0 },
          // The recording types from its second 0.3 on.
          { url: dTerminal, at: types - 0.5, plays: types - 0.3 },
          { url: dHome, at: here },
        ],
        lit: screen,
      }),
    ).pose(onDesk);
    add(
      'files',
      files({
        files: filesShow,
        programs: programsShow,
        programsLeave: appsLeave,
        filesLeave: dataLeaves,
        back,
        gone: types - 0.9,
      }),
    ).pose(onDesk);

    // The two devices held up before the town.
    const sinks = same.end + 0.8;
    const visit = (t: number, comes: number, goes: number) =>
      settling((t - comes) / 1.5) * (1 - smooth((t - goes) / 1.1));
    const pickUp = arrives - 0.2;
    const opens = any.end + 0.7;
    add(
      'phone',
      phone({
        takes: [
          { url: pHome, at: 0 },
          { url: pOpenTodos, at: opens, plays: opens },
          { url: pTick, at: opens + 0.9, plays: tick },
        ],
        taps: [
          { at: opens, spot: [0.519, 0.945] },
          { at: tick, spot: [0.062, 0.153] },
        ],
      }),
    ).pose((t) => ({
      ...held(0.56, -3 + 2.28 * visit(t, pickUp, sinks), PHONE),
      turn: -5,
    }));
    const comes = opens + 0.3;
    add(
      'big laptop',
      laptop({ takes: [{ url: dTick, at: 0, plays: tick + 0.18 }] }),
    ).pose((t) => ({
      ...held(-0.27, -3 + 2.48 * visit(t, comes, sinks), BIG),
      turn: 5,
    }));

    const lifts = studioOn + 1.3;
    const lowers = name.start - 0.5;
    const aside = through([
      [yours.start - 0.3, 0],
      [yours.start + 1.3, 1],
    ]);
    add(
      'phone again',
      phone({
        takes: [
          { url: pTwo, at: 0, plays: both },
          // Studio Mac goes away at 0.8 s; new todos of it arrive at 1.3 s.
          { url: pAway, at: off - 0.6, plays: off + 0.1 - 0.8 },
          { url: pBack, at: online2, plays: catches - 1.3 },
        ],
        taps: [
          { at: both + 0.4, spot: [0.173, 0.046] }, { at: both + 1.5, spot: [0.5, 0.484] },
          { at: both + 2.7, spot: [0.173, 0.046] }, { at: both + 3.6, spot: [0.5, 0.363] },
        ], // prettier-ignore
      }),
    ).pose((t) => {
      const u = aside(t);
      return {
        ...held(
          0.29 * u,
          -3 + (2.28 + 0.14 * u) * visit(t, lifts, lowers),
          PHONE * (1 - 0.26 * u),
        ),
        turn: -4 * u,
      };
    });
    add('laptop again', laptop({ takes: [{ url: dTodos, at: 0 }] })).pose(
      (t) => ({
        ...held(
          -0.2,
          -3 + 2.46 * visit(t, yours.start + 0.1, lowers),
          BIG * 0.62,
        ),
        turn: 4,
      }),
    );

    // The names of the two computers.
    const moments = {
      out: [[rented.start + 0.6, 0], [rented.start + 1.8, 1], [back, 1], [back + 1.6, 0]],
      leaves,
      arrives,
      sharp: [
        [pickUp - 0.4, 0], [pickUp + 0.5, 1], [sinks, 1], [sinks + 1.1, 0],
        [lifts - 0.4, 0], [lifts + 0.5, 1], [lowers, 1], [lowers + 1.1, 0],
      ],
    } as const; // prettier-ignore
    camera.pose(shot(moments));
    const homeRoof = seenAt(HOME.x + 0.25, HOME.y + 1.28, HOME.z);
    const studioRoof = seenAt(STUDIO.x + 0.25, STUDIO.y + 3.3, STUDIO.z);
    const covered = through([
      [comes, 1],
      [comes + 0.5, 0],
      [sinks + 0.4, 0],
      [sinks + 1, 1],
    ]);
    const last = through([
      [lowers, 1],
      [lowers + 0.7, 0],
    ]);
    add(
      'Home Mac',
      nameLabel('Home Mac', () => 1),
    ).pose((t) => ({
      ...label(moments, homeRoof.across, homeRoof.up, 0.03, t),
      seen: smooth((t - arrives + 0.3) / 0.7) * covered(t) * last(t),
    }));
    add(
      'Studio Mac',
      nameLabel('Studio Mac', (t) => (studioLit(t) > 0.5 ? 1 : 0)),
    ).pose((t) => ({
      ...label(moments, studioRoof.across, studioRoof.up, 0.03, t),
      seen: smooth((t - named) / 0.7) * last(t),
    }));

    add('Connect', words('Connect', 1)).pose((t) => ({
      ...label(moments, 0, 0.57, 0.17, t),
      seen: smooth((t - name.start - 0.5) / 1),
    }));
  },
  { theme: () => lightAt(hours, 0), daylight: (t) => lightAt(hours, t) },
);
