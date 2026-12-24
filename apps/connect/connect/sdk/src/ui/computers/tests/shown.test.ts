import { describe, expect, it } from 'vitest';
import {
  awayLine,
  changeFailed,
  computerForNew,
  hasManyComputers,
  reachableComputers,
} from '../index.ts';

const macbook = { computerId: 'macbook', name: 'MacBook', reachable: true };
const mini = { computerId: 'mini', name: 'Mini', reachable: true };
const both = { all: [macbook, mini], chosen: null };
const miniAway = {
  all: [macbook, { ...mini, reachable: false }],
  chosen: null,
};

describe('what an App says of its Computers', () => {
  it('names them on rows only when more than one is shown', () => {
    expect(hasManyComputers(both)).toBe(true);
    expect(hasManyComputers({ ...both, chosen: 'mini' })).toBe(false);
    expect(hasManyComputers(null)).toBe(false);
  });

  it('puts something new on the one picked, else on the first', () => {
    expect(computerForNew(both, 'mini')).toBe('mini');
    expect(computerForNew(both, null)).toBe('macbook');
  });

  it('puts nothing new on one that cannot be reached', () => {
    expect(reachableComputers(miniAway)).toEqual([macbook]);
    expect(computerForNew(miniAway, 'mini')).toBe('macbook');
    expect(computerForNew({ ...miniAway, chosen: 'mini' }, null)).toBeNull();
  });

  it('says which cannot be reached, or that there are none', () => {
    expect(awayLine(both)).toBe('MacBook and Mini can’t be reached');
    expect(awayLine({ all: [], chosen: null })).toBe(
      'No Computer runs this App',
    );
  });

  it('says why a change failed', () => {
    expect(changeFailed({ _tag: 'Refused', why: 'It is gone' })).toEqual({
      _tag: 'ChangeFailed',
      why: 'It is gone',
    });
  });
});
