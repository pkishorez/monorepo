import type { FilmProps } from '../../../../../../../../shared/big-picture/index.ts';
import {
  Cross,
  Drum,
  Film,
  Part,
  Shake,
  Sheet,
  Slab,
  Tick,
  Words,
} from '../../../../../../../../shared/film/index.ts';

const FIELDS = [
  { name: 'Id', type: 'text', fill: 'sand', good: '4', bad: '5' },
  {
    name: 'Title',
    type: 'text',
    fill: 'honey',
    good: 'Buy milk',
    bad: 'Call Maya',
  },
  { name: 'Project', type: 'text', fill: 'leaf', good: 'Home', bad: 'Home' },
  { name: 'Day', type: 'a day', fill: 'ice', good: 'Today', bad: 'Maybe' },
] as const;
const WRONG = 3;
const row = (i: number) => 64 + i * 44;
const TABLE = 284;

export function SchemaFilm({ reached }: FilmProps) {
  const isSaving = reached('save') && !reached('fit');
  const isRead = reached('read');
  const isWrong = reached('fit') && !isRead;
  const isStored = reached('fit');
  const hasValues = isSaving || isRead;
  const isChecked = (reached('checked') && isSaving) || reached('out');
  return (
    <Film>
      <Part at={[reached('save') ? 104 : 200, 122]}>
        <Sheet
          size={[200, 232]}
          title={reached('effect') ? 'Effect Schema' : 'Task'}
        />
        {FIELDS.map(({ name, type }, i) => (
          <Part
            key={name}
            at={[0, row(i) - 122]}
            isShown={reached('holds')}
            after={i * 0.1}
          >
            <Slab size={[180, 38]} fill="card" />
            <Words at={[-78, 0]} align="start" size={17}>
              {name}
            </Words>
            <Part at={[0, 0]} isShown={reached('type')} after={i * 0.08}>
              <Words at={[78, 0]} align="end" ink="var(--muted-foreground)">
                {type}
              </Words>
            </Part>
          </Part>
        ))}
      </Part>
      <Part at={[200, TABLE]} isShown={reached('save')}>
        <Drum size={[384, 62]} />
        <Words at={[-172, 7]} align="start" size={17}>
          Your table
        </Words>
      </Part>
      <Part
        at={isStored ? [298, TABLE + 10] : [298, row(1)]}
        isShown={isStored}
      >
        <Slab size={[120, 28]} fill="honey" says="Buy milk" />
      </Part>
      {FIELDS.map(({ name, fill, good, bad }, i) => (
        <g key={name}>
          <Part
            at={[298, isStored && !isRead ? TABLE : row(i)]}
            isShown={hasValues}
            after={i * 0.05}
          >
            <Slab size={[160, 38]} fill={fill} says={good} textSize={17} />
            <Tick at={[80, -12]} isShown={isChecked} />
          </Part>
          <Part
            at={[298, row(i)]}
            isShown={isWrong}
            isQuiet={reached('refused') && i !== WRONG}
            after={isWrong ? 0.5 : 0}
          >
            <Shake when={isWrong && i === WRONG} after={1}>
              <Slab
                size={[160, 38]}
                fill={i === WRONG ? 'rose-soft' : fill}
                edge={i === WRONG ? 'var(--rose)' : 'transparent'}
                says={bad}
                textSize={17}
              />
            </Shake>
          </Part>
        </g>
      ))}
      <Cross
        at={[378, row(WRONG) - 12]}
        isShown={reached('refused') && !isRead}
      />
    </Film>
  );
}
