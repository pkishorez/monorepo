import type { FilmProps } from '../../../../../shared/big-picture/index.ts';
import {
  Cross,
  Film,
  Line,
  Part,
  Shake,
  Sheet,
  Slab,
  Words,
} from '../../../../../shared/film/index.ts';

const OLD = ['Buy milk', 'Fix door'] as const;
const TASKS = ['Book flights', 'Pack bags'] as const;
const CHANGE = 102;
const JOIN = 298;

export function PainPointsFilm({ reached }: FilmProps) {
  const isHard = reached('hard');
  const isChanged = reached('changes');
  const isOld = reached('old');
  const isJoin = reached('joins');
  return (
    <Film>
      <Part
        at={[CHANGE, 194]}
        isShown={isHard}
        isQuiet={isJoin}
        after={isChanged ? 0 : 0.5}
      >
        <Sheet size={[188, 236]} title={isChanged ? 'Your app changes' : ''} />
        <Part at={[0, 0]} isShown={!isChanged}>
          <Words size={48}>1</Words>
        </Part>
        <Part at={[0, -50]} isShown={isChanged}>
          <Part at={[-38, 0]}>
            <Slab size={[92, 44]} fill="honey" says="Title" textSize={17} />
          </Part>
          <Part at={[50, 0]}>
            <Slab size={[72, 44]} fill="plum" says="Who" textSize={17} />
          </Part>
        </Part>
        <Part at={[0, 0]} isShown={isOld}>
          <Words size={15}>Already saved</Words>
        </Part>
        {OLD.map((name, i) => (
          <Part key={name} at={[0, 40 + i * 50]} isShown={isOld}>
            <Part at={[-38, 0]}>
              <Slab size={[92, 42]} fill="honey" says={name} />
            </Part>
            <Part at={[50, 0]}>
              <Shake when={isOld} after={0.4}>
                <Slab
                  size={[72, 42]}
                  fill="rose-soft"
                  isDashed
                  edge="var(--rose)"
                  says="Who?"
                />
              </Shake>
            </Part>
          </Part>
        ))}
      </Part>
      <Cross at={[190, 84]} isShown={isOld && !isJoin} />
      <Part at={[JOIN, 194]} isShown={isHard} after={isChanged ? 0 : 0.6}>
        <Sheet size={[188, 236]} title={isJoin ? 'Not together' : ''} />
        <Part at={[0, 0]} isShown={!isJoin}>
          <Words size={48}>2</Words>
        </Part>
        <Part at={[0, -50]} isShown={isJoin}>
          <Slab size={[148, 44]} fill="leaf" says="Trip" textSize={17} />
        </Part>
        {TASKS.map((name, i) => (
          <Part key={name} at={[0, 40 + i * 50]} isShown={isJoin}>
            <Slab size={[148, 42]} fill="honey" says={name} />
          </Part>
        ))}
      </Part>
      <Part at={[200, isHard ? 36 : 160]}>
        <Slab
          size={[384, 56]}
          fill="stone"
          says="Single table design"
          textSize={22}
        />
      </Part>
      <Line
        from={[JOIN, 172]}
        to={[JOIN, 208]}
        isShown={isJoin}
        ink="var(--rose)"
      />
      <Shake when={isJoin} after={0.9}>
        <Cross at={[JOIN, 190]} isShown={isJoin} />
      </Shake>
    </Film>
  );
}
