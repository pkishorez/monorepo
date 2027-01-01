import type { SceneProps } from '../../../../shared/landing/index.ts';

const DATABASES = ['DynamoDB', 'SQLite', 'IndexedDB'] as const;
const LINES = ['M0 50H50V16.67H100', 'M0 50H100', 'M0 50H50V83.33H100'];
const BOX =
  'flex h-12 items-center justify-center rounded-control px-3 whitespace-nowrap @2xl/page:px-6';

function Lines({
  all,
  reached,
}: {
  readonly all: readonly string[];
  readonly reached: number;
}) {
  return (
    <div className="relative min-w-6 flex-1 self-stretch">
      {all.map((d, i) => (
        <svg
          key={d}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible transition-[clip-path] duration-500 ease-in-out"
          style={{
            clipPath: `inset(-2px ${i < reached ? '0%' : '100%'} -2px 0)`,
          }}
        >
          <path
            d={d}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.55}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ))}
    </div>
  );
}

export function DatabaseScene({ step }: SceneProps) {
  return (
    <div className="flex items-center py-2 text-label text-foreground">
      <span className={`${BOX} lit font-medium`}>Your app</span>
      <Lines all={['M0 50H100']} reached={1} />
      <span className={`${BOX} lit-ink font-semibold text-background`}>
        std-toolkit
      </span>
      <Lines all={LINES} reached={step} />
      <div className="grid h-48 grid-rows-3 items-center">
        {DATABASES.map((name, i) => (
          <span
            key={name}
            className={`${BOX} lit font-medium transition-opacity duration-300 ${i < step ? 'delay-300' : 'opacity-45'}`}
          >
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
