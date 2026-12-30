import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { between, blend, lightTheme, darkTheme } from '../theme/index.ts';
import { ball, box, code, custom, page } from '../blocks/index.ts';
import { film, type Score, type Studio, writeScore } from '../film/index.ts';
import { leftOf, onTopOf } from '../moves/index.ts';

const REST = 0.35;

const write = (inside: (studio: Studio) => void) =>
  writeScore(film('Test', inside));

const framesOf = (from: number, to: number) =>
  Array.from({ length: Math.floor((to - from) * 60) }, (_, i) => from + i / 60);

describe('when things happen', () => {
  it('starts each move after the one before it, with a rest between', () => {
    const { actions } = write(({ add }) => {
      const one = add('one', ball());
      const two = add('two', ball(), [3, 0]);
      one.travelTo([1, 0]);
      two.travelTo([4, 0]);
    });
    expect(actions[1]!.start).toBeCloseTo(actions[0]!.end + REST);
  });

  it('starts everything inside together at once, and goes on after the longest', () => {
    const { actions } = write(({ add, together }) => {
      const one = add('one', ball());
      const two = add('two', ball(), [3, 0]);
      together(() => {
        one.travelTo([1, 0], { lasts: 1 });
        two.travelTo([4, 0], { lasts: 3 });
      });
      one.travelTo([0, 0]);
    });
    expect(actions[1]!.start).toBe(actions[0]!.start);
    expect(actions[2]!.start).toBeCloseTo(actions[1]!.end + REST);
  });

  it('starts a pinned move at its second, but never while the placed still moves', () => {
    const { actions } = write(({ add }) => {
      const one = add('one', ball());
      one.travelTo([1, 0], { at: 5, lasts: 2 });
      one.travelTo([2, 0], { at: 6 });
    });
    expect(actions[0]!.start).toBe(5);
    expect(actions[1]!.start).toBe(7);
  });

  it('plays what follows a line while it is said, and waits for its end before the next', () => {
    const { lines, actions } = write(({ add, say }) => {
      const one = add('one', ball());
      say('A long line, with many words in it.');
      one.press();
      say('The next.');
    });
    expect(actions[1]!.start).toBe(lines[0]!.start);
    expect(lines[1]!.start).toBeGreaterThan(lines[0]!.end);
  });

  it('takes as long as the recorded voice', () => {
    const text = 'Now it jumps.';
    const { lines } = writeScore(
      film('Test', ({ say }) => {
        say(text);
        say('After.');
      }),
      { recordings: { [text]: { file: '/a.m4a', seconds: 20 } } },
    );
    expect(lines[0]!.end - lines[0]!.start).toBe(20);
    expect(lines[1]!.start).toBeGreaterThan(20);
  });
});

const gravity = 50;
const FRAME = 1 / 240;

const speedOf = (at: (t: number) => number, t: number) =>
  (at(t + FRAME) - at(t)) / FRAME;

describe('a fall', () => {
  const dropped = (block = ball()) => {
    let drop = { start: 0, lands: 0, end: 0 };
    const score = write(({ add }) => {
      drop = add('one', block).drop();
    });
    return { ...drop, y: (t: number) => score.blocks[0]!.at(t).y };
  };

  it('only ever gets faster until it touches the floor', () => {
    const { start, lands, y } = dropped();
    for (const t of framesOf(start, lands - 2 / 60))
      expect(speedOf(y, t + 1 / 60)).toBeLessThan(speedOf(y, t));
    expect(speedOf(y, lands - 2 * FRAME)).toBeLessThan(-20);
    expect(y(lands)).toBeCloseTo(0);
    expect(y(lands - 1 / 60)).toBeGreaterThan(0.3);
  });

  it('bounces a ball a little, lower each time, and never a block', () => {
    const { lands, end, y } = dropped();
    const bounces = framesOf(lands, end).map(y);
    expect(Math.max(...bounces)).toBeGreaterThan(0.3);
    expect(Math.max(...bounces)).toBeLessThan(1);
    expect(Math.min(...bounces)).toBeGreaterThanOrEqual(-1e-9);
    expect(y(end)).toBe(0);
    const fallen = dropped(box());
    for (const t of framesOf(fallen.lands, fallen.end))
      expect(fallen.y(t)).toBe(0);
  });

  it('flattens on the floor, and springs off round', () => {
    let lands = 0;
    const { blocks } = write(({ add }) => {
      lands = add('one', ball()).drop().lands;
    });
    const at = (t: number) => blocks[0]!.at(lands + t);
    expect(at(0.05)).toMatchObject({ y: 0 });
    expect(at(0.05).flat).toBeGreaterThan(0.08);
    expect(at(0.12).y).toBeGreaterThan(0);
    expect(at(0.12).flat).toBeLessThan(0.02);
  });

  it('is heard at each touch, louder first', () => {
    let lands = 0;
    const { sounds } = write(({ add }) => {
      lands = add('one', ball({ sound: '/land.flac' })).drop().lands;
    });
    expect(sounds[0]!.at).toBe(lands);
    expect(sounds.length).toBeGreaterThan(1);
    expect(sounds[1]!.gain).toBeLessThan(sounds[0]!.gain / 2);
  });
});

describe('a leap', () => {
  const jump = (up?: number) => {
    let leap = { start: 0, leaves: 0, lands: 0, end: 0 };
    const score = write(({ add }) => {
      const step = add('step', box({ size: [3, 1.2, 2.4] }), [2.6, 0]);
      const one = add('one', ball(), [-0.6, 0]);
      leap = one.leapTo(onTopOf(step), up === undefined ? {} : { up });
    });
    return {
      ...leap,
      at: (t: number) => score.blocks[1]!.at(t),
      step: (t: number) => score.blocks[0]!.at(t),
    };
  };

  it('sinks and leans away first, for under half a second', () => {
    const { start, leaves, at } = jump();
    expect(leaves - start).toBeGreaterThan(0.3);
    expect(leaves - start).toBeLessThan(0.5);
    expect(at(start + 0.24).flat).toBeGreaterThan(0.08);
    expect(at(start + 0.24).swayX).toBeLessThan(-0.03);
    for (const t of framesOf(start, leaves)) expect(at(t).x).toBeCloseTo(-0.6);
  });

  it('is thrown once: one speed across, one gravity down', () => {
    const { leaves, lands, at } = jump();
    const across = 3.2 / (lands - leaves);
    for (const t of framesOf(leaves + FRAME, lands - 3 * FRAME)) {
      expect(speedOf((s) => at(s).x, t)).toBeCloseTo(across, 4);
      const pull =
        (at(t + 2 * FRAME).y - 2 * at(t + FRAME).y + at(t).y) / FRAME ** 2;
      expect(pull).toBeCloseTo(-gravity, 3);
    }
  });

  it('goes over the edge it lands behind, never through it', () => {
    const { leaves, lands, at } = jump(0.3);
    const edge = 2.6 - 1.5;
    for (const t of framesOf(leaves, lands))
      if (at(t).x + 0.5 * 0.7 > edge) expect(at(t).y).toBeGreaterThan(1.2);
  });

  it('is squashed as it lands, and still at the end', () => {
    const { lands, end, at } = jump();
    const flats = framesOf(lands, end).map((t) => at(t).flat);
    expect(Math.max(...flats)).toBeGreaterThan(0.04);
    expect(Math.max(...flats)).toBeLessThan(0.15);
    expect(at(end).flat).toBeCloseTo(0);
  });
});

describe('a placed on another', () => {
  const topOf = (placed: Score['blocks'][number], t: number) =>
    placed.at(t).y + placed.block.size[1] * (1 - placed.at(t).flat);

  it('makes it give, and goes down with it, with no gap', () => {
    let leap = { lands: 0, end: 0 };
    let press = { start: 0, down: 0, end: 0 };
    const { blocks } = write(({ add }) => {
      const under = add('under', box(), [3, 0]);
      const over = add('over', box({ size: 'small' }));
      leap = over.leapTo(onTopOf(under));
      press = under.press();
    });
    const [under, over] = [blocks[0]!, blocks[1]!];
    expect(under.at(leap.lands + 0.08).flat).toBeGreaterThan(0.005);
    expect(under.at(press.down).flat).toBeCloseTo(0.08);
    for (const t of framesOf(leap.lands, press.end))
      expect(over.at(t).y).toBeCloseTo(topOf(under, t));
  });

  it('passes a landing on to all it stands on, softer each time', () => {
    let lands = 0;
    const { blocks } = write(({ add }) => {
      const low = add('low', box());
      const high = add('high', box(), onTopOf(low));
      lands = add('one', ball(), onTopOf(high)).drop().lands;
    });
    const [low, high] = blocks.map((placed) => placed.at(lands + 0.08).flat);
    expect(high).toBeGreaterThan(0.005);
    expect(low).toBeCloseTo(high! / 2);
  });

  it('is carried along and turned along, until it leaps off', () => {
    const { blocks, actions } = write(({ add }) => {
      const under = add('under', box());
      const over = add('over', ball(), onTopOf(under));
      under.travelTo([4, 1]);
      under.turnTo(90);
      over.leapTo([0, 0]);
      under.travelTo([4, 4]);
    });
    const [, over] = [blocks[0]!, blocks[1]!];
    expect(over.at(actions[0]!.end)).toMatchObject({ x: 4, y: 2, z: 1 });
    expect(over.at(actions[1]!.end).turn).toBeCloseTo(90);
    expect(over.at(actions[2]!.end)).toMatchObject({ x: 0, y: 0, z: 0 });
    expect(over.at(actions[3]!.end)).toMatchObject({ x: 0, y: 0, z: 0 });
  });

  it('can drop onto it', () => {
    let lands = 0;
    const { blocks } = write(({ add }) => {
      const under = add('under', box());
      under.drop();
      lands = add('over', ball(), onTopOf(under)).drop().lands;
    });
    expect(blocks[1]!.at(lands).y).toBeCloseTo(2);
    expect(blocks[1]!.at(lands + 3).y).toBeCloseTo(2);
  });
});

describe('any second, in any order', () => {
  const story = film('Test', ({ add, camera }) => {
    const wall = add('wall', box(), [4, 0]);
    const one = add('one', ball(), [-4, 0]);
    camera.open(wall, one);
    one.drop();
    one.travelTo(leftOf(wall));
    camera.follow(one);
    one.leapTo([-4, 0]);
  });

  it('gives the same picture however it is reached', () => {
    const seconds = framesOf(0, 10);
    const look = (score: Score, t: number) => [
      ...score.blocks.map((placed) => placed.at(t)),
      score.camera.track.at(t),
    ];
    const [forwards, backwards] = [writeScore(story), writeScore(story)];
    const there = seconds.map((t) => look(forwards, t));
    const back = [...seconds].reverse().map((t) => look(backwards, t));
    expect(back.reverse()).toEqual(there);
  });

  it('ends a move where it was sent', () => {
    const score = writeScore(story);
    const one = score.blocks[1]!;
    expect(one.at(score.actions[1]!.end).x).toBeCloseTo(1.7);
    expect(one.at(score.seconds).x).toBeCloseTo(-4);
    expect(one.at(score.seconds).flat).toBeCloseTo(0);
  });

  it('never jumps between two pictures', () => {
    const score = writeScore(story);
    const one = score.blocks[1]!;
    for (const t of framesOf(1, score.seconds)) {
      const [a, b] = [one.at(t), one.at(t + 1 / 60)];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.6);
    }
  });
});

describe('from one theme to another', () => {
  it('looks half as bright halfway', () => {
    expect(blend('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});

describe('what a browser needs', () => {
  it('is nothing for clay, and HTML-in-canvas as soon as one page is added', () => {
    expect(write(({ add }) => add('one', ball())).needs).toEqual([]);
    expect(
      write(({ add }) => {
        add('one', page({ html: '' }));
        add('two', page({ html: '' }));
      }).needs,
    ).toEqual(['html-in-canvas']);
  });
});

describe('code', () => {
  const before = 'const one = load()\nstart(one)';
  const after = 'const one = load()\nconst two = save(one)\nstart(two)';

  const written = () => {
    const at = { first: 0, second: 0, marked: 0 };
    const score = write(({ add }) => {
      const snippet = add('code', code({ lines: 3, columns: 24 }));
      at.first = snippet.write(before).end;
      at.second = snippet.write(after).end;
      at.marked = snippet.mark('save(one)').end;
      textAt = snippet.textAt;
    });
    return { ...at, score };
  };
  let textAt: (
    t: number,
  ) => readonly { text: string; row: number; column: number; seen: number }[];

  const read = (t: number, least = 0.99) =>
    textAt(t)
      .filter(({ seen }) => seen >= least)
      .toSorted((a, b) => a.row - b.row || a.column - b.column)
      .map(({ text }) => text)
      .join(' ');

  it('shows nothing, then one text, then the next', () => {
    const { first, second } = written();
    expect(read(0)).toBe('');
    expect(read(first)).toBe('const one = load ( ) start ( one )');
    expect(read(second)).toBe(
      'const one = load ( ) const two = save ( one ) start ( two )',
    );
  });

  it('keeps the words both have, and moves them to their new line', () => {
    const { first, second } = written();
    const start = (t: number) => textAt(t).find(({ text }) => text === 'start');
    expect(start(first)).toMatchObject({ row: 1, seen: 1 });
    expect(start((first + second) / 2)?.seen).toBe(1);
    expect(start(second)).toMatchObject({ row: 2, seen: 1 });
  });

  it('never lets go of a line that stays, however often the code changes', () => {
    const starts: number[] = [];
    let textAt: (t: number) => readonly { text: string; seen: number }[];
    write(({ add }) => {
      const block = add('code', code({ lines: 4, columns: 20 }));
      for (const middle of ['one', 'two\nthree', 'four\nthree'])
        starts.push(block.write(`start {\n${middle}\n}`).start);
      textAt = block.textAt;
    });
    for (const t of framesOf(starts[1]!, starts[2]! + 2))
      expect(
        Math.max(
          ...textAt!(t)
            .filter(({ text }) => text === '}')
            .map(({ seen }) => seen),
        ),
      ).toBe(1);
  });

  it('changes a line whole when little of it stays', () => {
    let end = 0;
    let textAt: (t: number) => readonly { text: string; seen: number }[];
    write(({ add }) => {
      const block = add('code', code({ lines: 1, columns: 40 }));
      block.write('return new User()');
      end = block.write('return yield* new NotFound()').start;
      textAt = block.textAt;
    });
    const seen = textAt!(end + 0.4).map((word) => word.seen);
    expect(Math.max(...seen)).toBe(0);
  });

  it('dims all but the marked part', () => {
    const { marked } = written();
    expect(read(marked)).toBe('save ( one )');
    expect(read(marked, 0.1)).toContain('const two');
  });

  it('says so when the code does not fit, or does not hold the marked part', () => {
    const snippet =
      (
        use: (block: {
          write: (s: string) => unknown;
          mark: (s: string) => unknown;
        }) => void,
      ) =>
      () =>
        write(({ add }) => use(add('code', code({ lines: 1, columns: 9 }))));
    expect(snippet((block) => block.write('much too long'))).toThrow('holds');
    expect(
      snippet((block) => {
        block.write('one');
        block.mark('two');
      }),
    ).toThrow('does not say "two"');
  });
});

describe('where the camera stands', () => {
  it('sees the film from the angle it was given, from the first second', () => {
    const { camera } = write(({ add, camera }) => {
      const one = add('one', ball());
      camera.stand({ turn: -1, tilt: 22 });
      camera.open(one);
      camera.show([one]);
    });
    expect(camera.track.at(0)).toMatchObject({ turn: -1, tilt: 22 });
    expect(camera.track.at(5)).toMatchObject({ turn: -1, tilt: 22 });
  });

  it('goes to the height it is shown from', () => {
    const { camera } = write(({ add, camera }) => {
      camera.show([add('one', ball())], { tilt: 34 });
    });
    expect(camera.track.at(0).tilt).toBe(14);
    expect(camera.track.at(5).tilt).toBeCloseTo(34);
  });
});

it('writes code while its panel still falls, so it lands with its words on', () => {
  const { actions } = write(({ add, together }) => {
    const text = add('code', code({ lines: 1, columns: 10 }));
    together(() => {
      text.drop();
      text.write('one');
    });
  });
  const [drop, written] = actions;
  expect(written!.start).toBe(drop!.start);
  expect(written!.end).toBeLessThan(drop!.end);
});

describe('what happens while a line is said', () => {
  const text = 'The answer is on a server, far away.';
  const words = [0, 0.2, 0.6, 0.7, 0.8, 0.9, 1.5, 1.8];
  const recordings = { [text]: { file: '/a.m4a', seconds: 2, words } };

  it('lands a block on the word that names it', () => {
    const { lines, blocks, sounds } = writeScore(
      film('Test', ({ add, say }) => {
        const server = add('server', box({ sound: '/thud.flac' }));
        say(text, (on) => server.drop({ lands: on('server') }));
      }),
      { recordings },
    );
    const spoken = lines[0]!.start + 0.9;
    expect(sounds[0]!.at).toBeCloseTo(spoken);
    expect(blocks[0]!.at(spoken).y).toBeCloseTo(0);
  });

  it('says the next line when this one ends, even if something still moves', () => {
    const { lines } = writeScore(
      film('Test', ({ add, say }) => {
        const one = add('one', ball());
        say(text, () => one.travelTo([4, 0], { lasts: 9 }));
        say('Next.');
      }),
      { recordings },
    );
    expect(lines[1]!.start - lines[0]!.end).toBeLessThan(0.4);
  });

  it('guesses where a word is until the voice is recorded, and refuses one nobody says', () => {
    const at: number[] = [];
    write(({ say }) => {
      const line = say(text, (on) => at.push(on('answer'), on('far')));
      at.push(line.start, line.end);
    });
    const [answer, far, start, end] = at as [number, number, number, number];
    expect(start < answer && answer < far && far < end).toBe(true);
    expect(() =>
      write(({ say }) => say(text, (on) => void on('client'))),
    ).toThrow('does not say "client"');
  });
});

describe('a film on a wall', () => {
  it('is seen straight from the front', () => {
    const { camera } = writeScore(
      film('Test', ({ add, camera }) => camera.open(add('one', ball())), {
        onWall: true,
      }),
    );
    expect(camera.track.at(0)).toMatchObject({ turn: 0, tilt: 0 });
  });

  it('shows a block only from when it appears until it vanished', () => {
    const { actions, blocks } = write(({ add }) => {
      const one = add('one', box(), [0, 2, 0]);
      one.appear({ at: 1 });
      one.vanish({ at: 3 });
    });
    const sizeAt = (t: number) => blocks[0]!.at(t).scale;
    expect(sizeAt(0)).toBe(0);
    expect(sizeAt(actions[0]!.end)).toBe(1);
    expect(blocks[0]!.at(2).y).toBeCloseTo(2);
    expect(sizeAt(actions[1]!.end)).toBeCloseTo(0);
  });

  it('rises out of the floor without passing its place, and sinks back', () => {
    const { actions, blocks } = write(({ add }) => {
      const one = add('one', box());
      one.rise({ at: 1 });
      one.sink({ at: 4 });
    });
    const [up, down] = actions;
    const { size } = blocks[0]!.block;
    expect(blocks[0]!.at(0.5).scale).toBe(0);
    expect(blocks[0]!.at(up!.start).y).toBeLessThan(-size[1]);
    for (const t of framesOf(up!.start, up!.end))
      expect(blocks[0]!.at(t).y).toBeLessThanOrEqual(0);
    expect(blocks[0]!.at(up!.end).y).toBeCloseTo(0);
    expect(blocks[0]!.at(down!.end).scale).toBe(0);
  });

  it('fades what is only printed, and keeps its size', () => {
    const { actions, blocks } = write(({ add }) => {
      add(
        'one',
        custom({
          size: [1, 1, 0.02],
          fades: true,
          build: () => ({ object: new Group() }),
        }),
      ).appear({ at: 1 });
    });
    const { start, end } = actions[0]!;
    expect(blocks[0]!.at(start).seen).toBe(0);
    expect(blocks[0]!.at(end).seen).toBe(1);
    for (const t of framesOf(start, end))
      expect(blocks[0]!.at(t).scale).toBe(1);
  });

  it('lingers half way in one smooth glide, without stopping or leaning', () => {
    const { actions, blocks } = write(({ add }) => {
      add('one', box()).travelTo([6, 0], {
        lasts: 2,
        linger: 0.15,
        lean: false,
      });
    });
    const { start, end } = actions[0]!;
    const steps = framesOf(start, end).map((t) => {
      expect(blocks[0]!.at(t).swayX).toBeCloseTo(0);
      return blocks[0]!.at(t + 1 / 60).x - blocks[0]!.at(t).x;
    });
    for (const step of steps.slice(1, -1)) expect(step).toBeGreaterThan(0);
    expect(steps[60]!).toBeLessThan(Math.max(...steps) / 4);
    expect(blocks[0]!.at(start + 1).x).toBeCloseTo(3);
    expect(blocks[0]!.at(end).x).toBeCloseTo(6);
  });

  it('goes over in an arc, and arrives where it was sent', () => {
    const { actions, blocks } = write(({ add }) => {
      add('one', ball(), [0, 1, 0]).travelTo([4, 1, 0], { arc: 2 });
    });
    const { start, end } = actions[0]!;
    expect(blocks[0]!.at((start + end) / 2).y).toBeCloseTo(3);
    expect(blocks[0]!.at(end).y).toBeCloseTo(1);
  });
});

it('keeps the wall colour local to the film when switching themes', () => {
  const original = lightTheme.ground;
  const score = writeScore(
    film('Test', () => {}, {
      theme: (base) => ({ ...base, ground: base.colours.blue }),
    }),
  );
  for (const base of [lightTheme, darkTheme]) {
    expect(score.theme(base).ground).toBe(base.colours.blue);
    expect(write(() => {}).theme(base)).toBe(base);
  }
  expect(lightTheme.ground).toBe(original);
});

it('mixes two themes, and is each of them at its end', () => {
  const night = {
    ...lightTheme,
    back: '#000000',
    haze: 1,
    tint: [0, 0, 0],
  } as const;
  const day = { ...lightTheme, back: '#ffffff', haze: 0 };
  expect(between(day, night, -1)).toEqual(day);
  expect(between(day, night, 2)).toEqual(night);
  const half = between(day, night, 0.5);
  expect(half.haze).toBe(0.5);
  expect(half.tint[0]).toBeCloseTo(day.tint[0] / 2);
  expect(half.back).not.toBe(day.back);
  expect(half.back).not.toBe(night.back);
});

it('hands the light of each second to whoever draws the film', () => {
  const score = writeScore(
    film('Test', () => {}, {
      daylight: (t, base) => ({ ...base, haze: t }),
    }),
  );
  expect(score.daylight?.(3, lightTheme).haze).toBe(3);
  expect(write(() => {}).daylight).toBeUndefined();
});

it('films a tall picture, and holds the camera where it was put', () => {
  const place = { x: 0, y: 0, z: 0, wide: 10 };
  const score = writeScore(
    film('Test', ({ camera }) => camera.stand(place), {
      onWall: true,
      shape: 'tall',
    }),
  );
  expect(score.ratio).toBeCloseTo(9 / 16);
  expect(score.camera.track.at(0)).toMatchObject(place);
  expect(score.camera.track.at(60)).toMatchObject(place);
});

describe('code', () => {
  const RULE = "const Rule = make('Rule')\nuse(Rule, true)";
  const shownAt = (part?: string | readonly string[]) => {
    let seen: readonly { text: string; colour: string; seen: number }[] = [];
    write(({ add }) => {
      const block = add('code', code({ lines: 2, columns: 30 }));
      block.write(RULE);
      seen = block.textAt(block.mark(part).end);
    });
    return seen;
  };

  it('gives each kind of word its colour', () => {
    const colours = Object.fromEntries(
      shownAt().map(({ text, colour }) => [text, colour]),
    );
    expect(colours).toMatchObject({
      const: 'codeKeyword',
      Rule: 'codeText',
      make: 'codeName',
      "'Rule'": 'codeString',
      true: 'codeValue',
      ',': 'codeQuiet',
    });
  });

  it('keeps the surrounding code as visible as the film requests', () => {
    write(({ add }) => {
      const block = add('code', code({ lines: 2, columns: 30, dim: 0.6 }));
      block.write(RULE);
      const words = block.textAt(block.mark('true').end);
      expect(words.find((word) => word.text === 'true')?.seen).toBe(1);
      expect(words.find((word) => word.text === 'const')?.seen).toBeCloseTo(
        0.6,
      );
    });
  });

  it('marks several parts at once', () => {
    const bright = shownAt(['const', 'true'])
      .filter(({ seen }) => seen === 1)
      .map(({ text }) => text);
    expect(bright).toEqual(['const', 'true']);
  });
});

describe('a flight', () => {
  const { camera } = write(({ camera: eye }) =>
    eye.fly(
      { at: 1, x: 0, wide: 10 },
      { at: 2, x: 4 },
      { at: 4, x: 5, wide: 20 },
    ),
  );
  const x = (t: number) => camera.track.at(t).x;

  it('passes through every stop, and stands still before and after', () => {
    expect([0, 1, 2, 4, 9].map(x)).toEqual([0, 0, 4, 5, 5]);
  });

  it('never stops or jumps in speed at a stop on its way', () => {
    const [before, after] = [x(2) - x(1.999), x(2.001) - x(2)];
    expect(before).toBeGreaterThan(0.0005);
    expect(after).toBeCloseTo(before, 4);
  });

  it('never goes past a stop, however short the time to the next', () => {
    const { camera: eye } = write(({ camera: one }) =>
      one.fly({ at: 0, x: 0 }, { at: 1, x: 10 }, { at: 9, x: 10.5 }),
    );
    for (let t = 0; t <= 9; t += 0.1)
      expect(eye.track.at(t).x).toBeLessThanOrEqual(10.5);
    expect(eye.track.at(1.5).x).toBeLessThan(10.2);
  });

  it('opens the lens and moves its focus from stop to stop, and is sharp without them', () => {
    const { camera: eye } = write(({ camera: one }) =>
      one.fly({ at: 0, blur: 0, focus: 0 }, { at: 2, blur: 1, focus: -4 }),
    );
    expect(eye.track.at(1).blur).toBeCloseTo(0.5);
    expect(eye.track.at(2).focus).toBe(-4);
    expect(camera.track.at(2).blur).toBe(0);
  });

  it('keeps what no stop names, and grows between those that do', () => {
    expect(camera.track.at(3).tilt).toBe(camera.track.at(0).tilt);
    expect(camera.track.at(2.5).wide).toBeCloseTo(Math.sqrt(200));
  });
});
