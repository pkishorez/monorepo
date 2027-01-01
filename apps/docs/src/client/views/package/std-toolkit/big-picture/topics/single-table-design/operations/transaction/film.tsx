import type { FilmProps } from '../../../../../../../shared/big-picture/index.ts';
import {
  Cross,
  Film,
  Part,
  Shake,
  Sheet,
  Slab,
  Spotlight,
  Tick,
  Words,
} from '../../../../../../../shared/film/index.ts';

const COLOURS = { task: 'honey', project: 'leaf' } as const;
const TASKS = ['Book flights', 'Pack bags'] as const;

export function TransactionFilm({ reached }: FilmProps) {
  const isTried = reached('finish');
  const isPointing = reached('task') && !reached('wrong');
  const isWrong = reached('wrong') && !reached('transaction');
  const isSaved = reached('both');
  const isNeither = reached('neither') && !reached('table');
  const isOne = reached('transaction');
  const isDone = (isTried && !isOne) || (isSaved && !isNeither);
  const isCounted = isSaved && !isNeither;
  return (
    <Film>
      <Part at={[200, 164]} isShown={isOne}>
        <Sheet
          size={[392, 300]}
          title={reached('table') ? 'One table' : 'One transaction'}
        />
      </Part>
      <Part at={[200, 90]}>
        <Slab size={[352, 72]} fill={COLOURS.project} />
        <Words at={[-152, 0]} align="start" size={22} ink="var(--on-colour)">
          Trip
        </Words>
        <Part at={[108, 0]} isShown={reached('two')}>
          <Shake when={isWrong}>
            <Slab
              size={[108, 48]}
              fill={isWrong ? 'rose-soft' : 'card'}
              edge={isWrong ? 'var(--rose)' : 'transparent'}
              says={isCounted ? '1 left' : '2 left'}
              textSize={19}
            />
          </Shake>
        </Part>
      </Part>
      {TASKS.map((name, i) => {
        const isMine = i === 1;
        return (
          <Part key={name} at={[200, 182 + i * 74]}>
            <Slab size={[352, 62]} fill={COLOURS.task} />
            <Words
              at={[-152, 0]}
              align="start"
              size={20}
              ink="var(--on-colour)"
            >
              {name}
            </Words>
            <Part at={[108, 0]}>
              <Slab
                size={[108, 44]}
                fill="card"
                says={isMine && isDone ? 'Done' : 'To do'}
                textSize={18}
              />
            </Part>
          </Part>
        );
      })}
      <Spotlight
        at={reached('count') ? [308, 90] : [308, 256]}
        size={[108, 46]}
        isShown={isPointing}
      />
      <Cross at={[362, 66]} isShown={isWrong} />
      <Tick at={[362, 66]} isShown={isCounted} />
      <Tick at={[362, 234]} isShown={isCounted} />
    </Film>
  );
}
