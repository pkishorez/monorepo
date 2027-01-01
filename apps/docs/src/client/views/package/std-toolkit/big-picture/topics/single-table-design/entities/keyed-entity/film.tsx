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

const TASKS = ['Book flights', 'Fix door', 'Pack bags', 'Buy milk'] as const;
const FIELDS = [
  { name: 'Id', value: '4', fill: 'sand' },
  { name: 'Title', value: 'Buy milk', fill: 'honey' },
  { name: 'Project', value: 'Home', fill: 'leaf' },
  { name: 'Day', value: 'Today', fill: 'ice' },
] as const;
const TITLE = 1;
const PATTERNS = [
  {
    asks: 'In this project?',
    cue: 'project',
    index: 'Primary index',
    key: 'Project',
    value: 'Home',
    keyCue: 'projectkey',
    fill: 'leaf',
    y: 106,
    from: 212,
  },
  {
    asks: 'Due today?',
    cue: 'today',
    index: 'Secondary index',
    key: 'Day',
    value: 'Today',
    keyCue: 'day',
    fill: 'ice',
    y: 222,
    from: 266,
  },
] as const;
const LEFT = 102;
const RIGHT = 298;

export function KeyedEntityFilm({ reached }: FilmProps) {
  const hasIds = reached('id');
  const isCard = reached('holds');
  const canFind = reached('find');
  const hasSchema = reached('schema');
  const isChecked = reached('checked');
  const isComplete = reached('complete');
  const isUntitled = reached('untitled') && !isComplete;
  const isRefused = reached('refused') && !isComplete;
  const isFinding = reached('asks');
  const isFilled = reached('fills');
  const isWhole = reached('together');
  const isNamed = reached('pattern');
  const isSaved = isFilled || (isChecked && !isFinding);
  return (
    <Film>
      {TASKS.map((name, i) => (
        <Part
          key={name}
          at={[200, 52 + i * 72]}
          isShown={!isCard}
          after={i * 0.06}
        >
          <Part at={[hasIds ? 34 : 0, 0]}>
            <Slab size={[260, 56]} fill="honey" says={name} textSize={20} />
          </Part>
          <Part at={[-136, 0]} isShown={hasIds} after={i * 0.08}>
            <Slab size={[60, 56]} fill="sand" says={`${i + 1}`} textSize={20} />
          </Part>
        </Part>
      ))}
      <Part at={[200, 20]} isShown={isCard}>
        <Words size={20}>{isFilled ? 'Every task' : 'Task'}</Words>
      </Part>
      <Part
        at={[LEFT, 178]}
        isShown={isCard}
        isQuiet={isFinding && !isFilled}
        after={0.3}
      >
        <Sheet
          size={[188, 276]}
          title={hasSchema ? 'Schema' : 'What it holds'}
        />
      </Part>
      <Part
        at={[RIGHT, 178]}
        isShown={canFind}
        isQuiet={hasSchema && !isFinding}
      >
        <Sheet
          size={[188, 276]}
          title={isNamed ? 'Access patterns' : 'How you find it'}
        />
      </Part>
      {FIELDS.map(({ name, value, fill }, i) => {
        const isWrong = isUntitled && i === TITLE;
        const isKey = PATTERNS.some(
          ({ key, cue }) => key === name && reached(cue),
        );
        return (
          <Part
            key={name}
            at={[LEFT, 104 + i * 54]}
            isShown={hasSchema}
            isQuiet={isFinding && !isFilled && !isKey}
            after={i * 0.1}
          >
            <Shake when={isWrong} after={0.3}>
              <Slab
                size={[160, 44]}
                fill={isWrong ? 'rose-soft' : fill}
                isDashed={isWrong}
                edge={isWrong ? 'var(--rose)' : 'transparent'}
                says={isWrong ? 'Title?' : isSaved ? value : name}
                textSize={18}
              />
            </Shake>
          </Part>
        );
      })}
      <Cross at={[182, 138]} isShown={isRefused} />
      <Tick at={[190, 46]} isShown={isComplete} />
      <Part at={[RIGHT, 178]} isShown={isFinding && !reached('project')}>
        <Slab size={[160, 48]} fill="plum" says="?" textSize={24} />
      </Part>
      {PATTERNS.map(
        ({ asks, cue, index, key, value, keyCue, fill, y, from }) => {
          const hasKey = reached(keyCue);
          return (
            <g key={key}>
              <Part at={[RIGHT, y]} isShown={reached(cue)}>
                <Slab size={[164, 42]} fill="plum" says={asks} textSize={18} />
                <Words at={[0, 35]}>{index}</Words>
              </Part>
              <Part
                at={hasKey ? [RIGHT, y + 66] : [LEFT, from]}
                isShown={hasKey}
              >
                <Slab
                  size={[120, 36]}
                  fill={fill}
                  says={isFilled ? value : key}
                  textSize={17}
                />
              </Part>
            </g>
          );
        },
      )}
      <Spotlight
        at={[RIGHT, 138]}
        size={[170, 106]}
        isShown={isNamed && !isFilled}
      />
      <Tick at={[386, 46]} isShown={isWhole} />
    </Film>
  );
}
