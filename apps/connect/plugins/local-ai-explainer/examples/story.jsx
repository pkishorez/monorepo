import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Composition,
  Sequence,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from 'remotion';
const { sin, cos, PI } = Math;
const all = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const pulse = (x, a, b) => ramp(x, a, a + 0.11) * (1 - ramp(x, b - 0.11, b));
const pos = (x, y, s = 1) => 'translate(' + x + ' ' + y + ') scale(' + s + ')';
const grad = (id, colors, horizontal = false) => (
  <linearGradient id={id} x2={horizontal ? 1 : 0} y2={horizontal ? 0 : 1}>
    {colors.map((c, i) => (
      <stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
    ))}
  </linearGradient>
);
const halo = (id, c) => (
  <radialGradient id={id}>
    <stop stopColor={c} />
    <stop offset="1" stopColor={c} stopOpacity="0" />
  </radialGradient>
);
function Coast({ b, t }) {
  const clear = ramp(b, 4.72, 5.48),
    home = ramp(b, 5.86, 6.95);
  const flash =
    pulse(b, 1.03, 1.58) + pulse(b, 3.04, 3.68) + ramp(b, 5.16, 5.4);
  const answer = ramp(b, 5.62, 5.81);
  const x = 1020 - 42 * sin(t * 0.22) - home * 510,
    y = 492 + sin(t * 2.5) * 6 + home * 15;
  const zoom = 1 + 0.16 * sin((PI * b) / 7);
  return (
    <g>
      <defs>
        {grad('sky', ['#142043', '#406485', '#eead96', '#facd91'])}
        {grad('sea', ['#527d90', '#214765', '#101f3c'])}
        {grad('ray', ['#fff6ab', '#ffed9055', '#ffe79600'], true)}
        {halo('moon', '#ffe6ba')}
        {halo('fire', '#ffcc61')}
        {grad('mist', ['#a6bacc00', '#cbd4da', '#879eba00'])}
      </defs>
      <g
        transform={
          'translate(640 350) scale(' + zoom + ') translate(-640 -350)'
        }
      >
        <rect width="1280" height="720" fill="url(#sky)" />
        {all(77, (i) => (
          <circle
            key={i}
            cx={(i * 417) % 1280}
            cy={(i * 127) % 245}
            r={0.7 + (i % 3) * 0.4}
            fill="#fff8dc"
            opacity={0.5 + 0.35 * sin(i + t)}
          />
        ))}
        <circle
          cx="923"
          cy={157 - t * 0.76}
          r="178"
          fill="url(#moon)"
          opacity=".35"
        />
        <circle cx="923" cy={157 - t * 0.76} r="55" fill="#fff2ce" />
        {all(3, (i) => (
          <path
            key={i}
            d="M-40 405Q120 283 263 378T600 360T925 369T1340 310V490H-40Z"
            fill={['#817995', '#5e6c8c', '#3a5777'][i]}
            transform={pos(-i * 35, 20 * i)}
            opacity=".75"
          />
        ))}
        <rect y="430" width="1280" height="340" fill="url(#sea)" />
        {all(33, (i) => (
          <rect
            key={i}
            x={917 + sin(i * 21 + t) * i * 2 - (i % 6) * 9}
            y={432 + i * 7}
            width={18 + (i % 6) * 14}
            height="3"
            rx="2"
            fill="#fbcd9b"
            opacity={0.45 - i * 0.009}
          />
        ))}
        <path
          d="M0 385L120 339 227 373 322 362 399 419 456 498 294 532 0 559Z"
          fill="#192d4a"
        />
        <path
          d="M0 386L127 343 291 360 368 402 263 389 124 406Z"
          fill="#548083"
        />
        <path
          d="M0 463L88 405 186 425 260 391 216 502 63 557 0 539Z"
          fill="#263d5c"
        />
        <g transform="translate(269 200)">
          <path d="M-49 170L-28 0H28L49 170Z" fill="#ffdfb0" />
          <path d="M-42 114L-36 69 36 46 41 90Z" fill="#d85b4e" />
          <path d="M-49 170L-28 0H1L-5 170Z" fill="#512f4a" opacity=".4" />
          <path d="M-44 0H44V-10H-44ZM-34-54H34L0-80Z" fill="#142844" />
          <path
            d="M-26-53V-11H26V-53Z"
            fill="#ffcc72"
            stroke="#152740"
            strokeWidth="6"
          />
          <path
            d="M0-78V-92M-8-38V-10M-41-6V-26H41V-6"
            fill="none"
            stroke="#18253c"
            strokeWidth="3"
          />
          <path d="M-10 170V140Q0 127 10 140V170" fill="#26334e" />
          <rect x="-5" y="29" width="10" height="17" rx="4" fill="#1a354b" />
          <g transform="translate(-100 149)">
            <rect x="-42" y="-24" width="84" height="48" fill="#e9ad81" />
            <path d="M-57-24L-26-54H24L56-24Z" fill="#883f49" />
            <path d="M-28-13H-11V6H-28ZM10-13H27V6H10Z" fill="#ffe6a1" />
          </g>
        </g>
        <g
          opacity={flash}
          transform={
            'translate(269 168) rotate(' +
            (17 + sin(t * 1.3) * 2 + home * 17) +
            ')'
          }
        >
          <path d="M0-10L1100-164V164L0 10Z" fill="url(#ray)" />
          <circle r="88" fill="url(#fire)" />
          <circle r="13" fill="#fffcd8" />
        </g>
        <g
          transform={
            pos(x, y, 1 + home * 0.32) + ' rotate(' + sin(t * 2) * 4 + ')'
          }
        >
          <path d="M-96-26L-43-19H84L60 13H-55Z" fill="#172843" />
          <path
            d="M-88-22L-55 3H69"
            stroke="#ec835a"
            fill="none"
            strokeWidth="7"
          />
          <rect x="-40" y="-63" width="72" height="42" fill="#efb577" />
          <path
            d="M-48-65H37M-3-68V-112M-3-107L60-30"
            stroke="#1b3049"
            strokeWidth="6"
            fill="none"
          />
          <path d="M-33-55H-9V-35H-33ZM0-55H22V-35H0Z" fill="#142d46" />
          <path d="M-5-110L-42-102 -5-92Z" fill="#e46350" />
          <g opacity={answer}>
            <circle
              cx="-4"
              cy="-117"
              r={64 + 18 * sin(t * 5)}
              fill="url(#fire)"
            />
            <circle cx="-4" cy="-117" r="8" fill="#fffcd6" />
            <rect x="-33" y="-55" width="24" height="20" fill="#fff084" />
          </g>
        </g>
        {all(6, (i) => (
          <rect
            key={i}
            x={260 + 180 * sin(t * 0.27 + i * 2) + clear * 1350}
            y={124 + i * 52 + sin(t * 0.4 + i) * 16}
            width="1650"
            height="244"
            opacity={(1 - clear) * (0.55 + 0.24 * sin(t * 0.5 + i))}
            fill="url(#mist)"
            rx="120"
          />
        ))}
        {all(10, (i) => (
          <path
            key={i}
            d={
              'M-120 ' +
              (517 + i * 23) +
              ' ' +
              all(
                17,
                (k) => 'q22 ' + sin(t * 1.7 + i + k) * 17 + ' 48 0t48 0',
              ).join(' ') +
              'v220h-1750Z'
            }
            transform={pos(25 * sin(t + i), 0)}
            fill={
              ['#294e68', '#1f425f', '#1b3655', '#162f50', '#102440'][
                Math.floor(i / 2)
              ]
            }
            stroke="#83b6c4"
            strokeOpacity=".32"
            strokeWidth="2"
          />
        ))}
        {all(4, (i) => (
          <path
            key={i}
            transform={pos(
              ((t * 29 + i * 52) % 1600) - 155,
              112 + 28 * sin(t * 0.35 + i) + i * 21,
            )}
            d={
              'M-16 ' +
              (-6 - 6 * sin(t * 4 + i)) +
              'Q-5-9 0 0Q7-10 17 ' +
              (-6 - 6 * sin(t * 4 + i))
            }
            fill="none"
            stroke="#1f3551"
            strokeWidth="3"
          />
        ))}
      </g>
    </g>
  );
}
function Movie({ j, scenes }) {
  const f = useCurrentFrame();
  let at = 0,
    b = 0;
  const sound = scenes.map(({ frames }, i) => {
    const from = at;
    b += clamp((f - at) / frames);
    at += frames;
    return (
      <Sequence key={i} from={from} durationInFrames={frames}>
        <Audio src={staticFile(i + '.wav')} />
      </Sequence>
    );
  });
  const World = [Coast, Depot, Network][j];
  return (
    <AbsoluteFill style={{ backgroundColor: '#10172d' }}>
      {sound}
      <svg viewBox="0 0 1280 720" width="1280" height="720">
        <World b={b} t={f / 24} />
      </svg>
    </AbsoluteFill>
  );
}
registerRoot(() => (
  <Composition
    id="Lesson"
    component={Movie}
    width={1280}
    height={720}
    fps={24}
    durationInFrames={24}
    calculateMetadata={({ props }) => ({
      durationInFrames: props.scenes.reduce((n, s) => n + s.frames, 0),
    })}
  />
));

function Depot({ b, t }) {
  const dawn = ramp(b, 2.9, 5.05),
    open = ramp(b, 5.29, 5.61);
  const roll = ramp(b, 0.1, 1.17),
    through = ramp(b, 5.53, 6.12);
  const train = ramp(b, 6.13, 6.94);
  const scan = pulse(b, 1.12, 1.39) + pulse(b, 3, 3.22) + pulse(b, 5.01, 5.28);
  const red = pulse(b, 1.3, 2.22) + pulse(b, 3.13, 4.17);
  const x = 128 + 451 * roll + 442 * through + 1020 * train;
  const zoom = 1 + 0.26 * ramp(b, 1, 2) - 0.26 * ramp(b, 4.72, 5.55);
  const lamp = open ? '#91fac1' : red ? '#ff6559' : '#ffc267';
  const bob = sin(t * 4) * 2 - 12 * scan + 3 * sin(t * 13) * red;
  return (
    <g>
      <defs>
        {grad('night', ['#332956', '#675273', '#ee9383'])}
        {grad('morning', ['#76bbcd', '#ffdcab', '#ffa566'])}
        {grad('floor', ['#5d5167', '#30283e'])}
        {grad('gold', ['#fff2b1', '#ffbf4b', '#de7327'])}
        {grad('glass', ['#39707a', '#14263d'])}
        {halo('sun', '#fff5c2')}
        {halo('scan', lamp)}
      </defs>
      <g
        transform={
          'translate(640 360) scale(' + zoom + ') translate(-640 -360)'
        }
      >
        <rect width="1280" height="720" fill="url(#night)" />
        <rect width="1280" height="720" fill="url(#morning)" opacity={dawn} />
        <circle
          cx="430"
          cy={465 - 268 * dawn}
          r="218"
          fill="url(#sun)"
          opacity={dawn}
        />
        <circle cx="430" cy={465 - 268 * dawn} r="78" fill="#fff7c7" />
        {all(65, (i) => (
          <circle
            key={i}
            cx={(i * 307) % 1280}
            cy={(i * 173) % 300}
            r="1.6"
            fill="white"
            opacity={(1 - dawn) * (0.6 + 0.3 * cos(t + i))}
          />
        ))}
        {all(15, (i) => (
          <g key={i} transform={pos(i * 100 - 40, 282 + 64 * sin(i * 5))}>
            <rect
              width="98"
              height="330"
              fill={i % 2 ? '#805b75' : '#9a6679'}
            />
            {all(15, (k) => (
              <rect
                key={k}
                x={14 + (k % 3) * 29}
                y={18 + 32 * Math.floor(k / 3)}
                width="14"
                height="18"
                fill={k % 4 === 0 ? '#ffc777' : '#5a4764'}
                opacity={0.8 - 0.6 * dawn}
              />
            ))}
          </g>
        ))}
        <path d="M0 466H1280V720H0Z" fill="url(#floor)" />
        {all(16, (i) => (
          <path
            key={i}
            d={'M' + i * 82 + ' 466l' + (i * 55 - 420) + ' 270'}
            stroke="#c79799"
            opacity=".26"
            strokeWidth="2"
          />
        ))}
        <path
          d="M0 517H1280M0 588H1280M0 683H1280"
          stroke="#ba9392"
          strokeWidth="3"
          opacity=".4"
        />
        <g transform={pos(849 + 1020 * train, 214)}>
          <rect
            width="790"
            height="308"
            rx="86"
            fill="#b2d6d0"
            stroke="#263144"
            strokeWidth="9"
          />
          <path d="M0 113H790V222H0Z" fill="#2a5663" />
          {all(5, (i) => (
            <rect
              key={i}
              x={28 + 142 * i}
              y="124"
              width="119"
              height="83"
              rx="15"
              fill={i === 1 ? '#ffe8ad' : '#496f79'}
            />
          ))}
          <rect
            x="63"
            y="51"
            width="218"
            height="259"
            rx="18"
            fill="#27384e"
            stroke="#7b9caa"
            strokeWidth="8"
          />
          <path d="M0 231H56M289 231H780" stroke="#ea7056" strokeWidth="14" />
          {all(6, (i) => (
            <circle key={i} cx={72 + i * 82} cy="315" r="21" fill="#1a2638" />
          ))}
        </g>
        <path
          d="M-60 40H1300L1260 98H845L760 194H722L789 98H-60Z"
          fill="#242439"
        />
        <path
          d="M0 62H1280M60 74V481M732 80V550"
          stroke="#483957"
          strokeWidth="28"
        />
        {all(3, (i) => (
          <g key={i} transform={pos(175 + i * 219, 89)}>
            <path d="M0 0V51" stroke="#332b42" strokeWidth="5" />
            <path d="M-32 63L-13 43H13L32 63Z" fill="#37334b" />
            <rect x="-23" y="62" width="46" height="7" fill="#fff8c2" />
            <circle
              cy="68"
              r="78"
              fill="url(#sun)"
              opacity={0.5 - 0.4 * dawn}
            />
          </g>
        ))}
        <g transform="translate(749 85)">
          <rect width="75" height="470" fill="#27293f" />
          <rect x="10" width="13" height="470" fill="#574760" />
          <g transform={pos(63, -495 * open)}>
            <rect
              width="69"
              height="490"
              fill="#dc624f"
              stroke="#35283d"
              strokeWidth="6"
            />
            {all(12, (i) => (
              <path
                key={i}
                d={'M0 ' + (i * 40 + 9) + 'h68v24h-68Z'}
                fill="#ffab72"
              />
            ))}
          </g>
          <rect
            x="-42"
            y="235"
            width="86"
            height="116"
            rx="21"
            fill="#172338"
            stroke="#51445a"
            strokeWidth="6"
          />
          <circle cy="281" r="25" fill={lamp} />
          <circle cy="281" r="65" fill="url(#scan)" />
          <path d="M-17 325H19" stroke="#a1b8c0" strokeWidth="5" />
        </g>
        <g transform={pos(x, 538 - 32 * through, 1 - 0.15 * through)}>
          <ellipse cy="22" rx="116" ry="15" fill="#191728" opacity=".52" />
          {[-55, 55].map((dx) => (
            <g
              key={dx}
              transform={
                'translate(' +
                dx +
                ' -7) rotate(' +
                (x - 1020 * train) * 1.8 +
                ')'
              }
            >
              <circle r="33" fill="#161e30" />
              <circle r="19" fill="#859da4" />
              <path d="M-12 0H12M0-12V12" stroke="#314050" strokeWidth="7" />
            </g>
          ))}
          <g transform={pos(0, bob)}>
            <rect
              x="-100"
              y="-98"
              width="198"
              height="82"
              rx="34"
              fill="url(#gold)"
              stroke="#342a35"
              strokeWidth="5"
            />
            <rect
              x="-60"
              y="-74"
              width="81"
              height="33"
              rx="10"
              fill="#253846"
            />
            {[0, 1].map((i) => (
              <rect
                key={i}
                x={-52 + i * 35}
                y="-67"
                width="28"
                height="19"
                rx="4"
                fill={b > (i ? 3 : 5) ? '#4a6165' : '#99f5c2'}
              />
            ))}
            <g
              transform={
                'translate(23 -143) rotate(' + (red * 9 - scan * 7) + ')'
              }
            >
              <path d="M-36-39L-52-82" stroke="#202539" strokeWidth="6" />
              <circle cx="-52" cy="-82" r="11" fill={lamp} />
              <rect
                x="-74"
                y="-55"
                width="164"
                height="113"
                rx="48"
                fill="url(#gold)"
                stroke="#29263b"
                strokeWidth="6"
              />
              <rect
                x="-46"
                y="-38"
                width="124"
                height="75"
                rx="32"
                fill="url(#glass)"
              />
              {[-8, 44].map((i) => (
                <g key={i} transform={pos(i + scan * 7, 0)}>
                  {open ? (
                    <path
                      d="M-12 3Q0-22 12 3"
                      fill="none"
                      stroke="#a6ffdd"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                  ) : (
                    <ellipse
                      rx="8"
                      ry={
                        2 + 14 * (1 - Math.pow(Math.max(0, cos(t * 2.9)), 55))
                      }
                      fill="#cbfff1"
                    />
                  )}
                </g>
              ))}
              <circle cx="-60" cy="5" r="17" fill="#d47636" />
              <circle cx="-60" cy="5" r="9" fill="#ffcd6f" />
            </g>
            <g transform="translate(-130 -165)">
              <rect
                width="90"
                height="92"
                rx="6"
                fill="#cc8051"
                stroke="#482f39"
                strokeWidth="5"
              />
              <path d="M34 0H56V92H34Z" fill="#ffcd8b" />
              <rect x="56" y="51" width="23" height="22" fill="#ffdfac" />
            </g>
            <path
              d={'M110 -151L' + (747 - x) + ' -191V-152Z'}
              fill="#86f3ff"
              opacity={scan * 0.72}
            />
          </g>
        </g>
        {all(18, (i) => (
          <rect
            key={i}
            x={80 * i}
            y="623"
            width="47"
            height="8"
            fill="#edbe8a"
            opacity=".6"
          />
        ))}
        <path d="M0 673H1280V720H0Z" fill="#1c1a32" />
      </g>
    </g>
  );
}

function Network({ b, t }) {
  const good = ramp(b, 4.02, 4.48);
  const paid = ramp(b, 6, 6.15);
  const fail = pulse(b, 1, 1.73) + pulse(b, 3.21, 3.67);
  const reply = ramp(b, 5, 5.52);
  const a1 = ramp(b, 0.04, 1.04),
    a2 = ramp(b, 2.85, 3.28),
    a3 = ramp(b, 4.46, 5);
  const payment = ramp(b, 6.12, 6.34),
    duplicate = ramp(b, 6.61, 6.84);
  const glow = good ? '#73ffd5' : '#fc746d';
  const pathX = (u) => 240 + 800 * u,
    pathY = (u) => 339 - 104 * sin(PI * 2 * u);
  const curve = all(
    101,
    (i) => (i ? 'L' : 'M') + pathX(i / 100) + ' ' + pathY(i / 100),
  ).join(' ');
  const electric = '#91ffdf',
    yellow = '#ffd56c';
  const ticket = (x, y, s, key) => (
    <g transform={pos(x, y, s)}>
      <rect x="-75" y="-45" width="150" height="90" rx="13" fill={yellow} />
      <path
        d="M30-43V43"
        stroke="#865227"
        strokeWidth="3"
        strokeDasharray="5 4"
      />
      <path d="M-54-21H9M-54-8H-11M-54 17H8" stroke="#714329" strokeWidth="7" />
      <g opacity={key} transform="translate(52 0)">
        <circle cy="-12" r="10" fill="none" stroke="#714329" strokeWidth="5" />
        <path
          d="M0-3V24H9M0 12H9"
          stroke="#714329"
          strokeWidth="5"
          fill="none"
        />
      </g>
    </g>
  );
  const packet = (u, opacity, color, type) => (
    <g opacity={opacity}>
      {all(12, (i) => (
        <circle
          key={i}
          cx={pathX(u - i * 0.007)}
          cy={pathY(u - i * 0.007)}
          r={16 - i}
          fill={color}
          opacity={0.54 - i * 0.043}
        />
      ))}
      <g transform={pos(pathX(u), pathY(u))}>
        <circle r="99" fill="url(#energy)" opacity=".68" />
        {type === 'ticket' ? (
          ticket(0, 0, 0.77, 1)
        ) : (
          <>
            <rect
              x="-38"
              y="-30"
              width="76"
              height="60"
              rx="21"
              fill={color}
              stroke="#09192d"
              strokeWidth="4"
            />
            {type === 'error' ? (
              <path
                d="M-12-12L12 12M-12 12L12-12"
                stroke="#38122e"
                strokeWidth="7"
                strokeLinecap="round"
              />
            ) : type === 'ok' ? (
              <path
                d="M-18 0L-5 12 18-12"
                stroke="#14354b"
                strokeWidth="7"
                fill="none"
              />
            ) : (
              <path
                d="M-32-18L0 6 32-18"
                stroke="#0c444a"
                fill="none"
                strokeWidth="5"
              />
            )}
          </>
        )}
      </g>
    </g>
  );
  const focus = ramp(b, 5.85, 6.1);
  return (
    <g>
      <defs>
        {grad('void', ['#101633', '#18264a', '#11132b'])}
        {grad('rack', ['#5562a3', '#253061'])}
        {halo('energy', '#58ffd8')}
        {halo('heat', '#fa5476')}
        <pattern
          id="matrix"
          width="42"
          height="42"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="21" cy="21" r="1.7" fill="#b6bbff" opacity=".18" />
        </pattern>
      </defs>
      <rect width="1280" height="720" fill="url(#void)" />
      <rect width="1280" height="720" fill="url(#matrix)" />
      {all(9, (i) => (
        <path
          key={i}
          d={
            'M0 ' +
            (54 + i * 78) +
            'h' +
            (100 + i * 25) +
            'l69 69h640l92-92h450'
          }
          fill="none"
          stroke="#a5caff"
          strokeOpacity=".085"
          strokeWidth="2"
          strokeDasharray="49 8"
          strokeDashoffset={-t * 13}
        />
      ))}
      <g
        transform={
          'translate(640 360) scale(' +
          (1 + 0.1 * sin((b * PI) / 3) ** 2) +
          ') translate(-640 -360)'
        }
      >
        <path d={curve} fill="none" stroke="#0a1227" strokeWidth="55" />
        <path d={curve} fill="none" stroke="#465288" strokeWidth="39" />
        <path
          d={curve}
          fill="none"
          stroke="#8cddff"
          strokeWidth="4"
          strokeDasharray="5 23"
          strokeDashoffset={-t * 50}
        />
        {all(3, (i) => (
          <g
            key={i}
            transform={pos(pathX(0.25 + 0.25 * i), pathY(0.25 + 0.25 * i))}
          >
            <circle r="26" fill="#19264a" stroke="#859fec" strokeWidth="5" />
            <circle r={8 + 3 * sin(t * 4 - i)} fill="#b2ceff" />
          </g>
        ))}
        <g transform="translate(168 338)">
          <rect
            x="-81"
            y="-142"
            width="162"
            height="284"
            rx="35"
            fill="#4e5b97"
            stroke="#97b8fd"
            strokeWidth="5"
          />
          <rect
            x="-68"
            y="-129"
            width="136"
            height="258"
            rx="25"
            fill="#0b172e"
          />
          <path
            d="M-18-115H18M-20 113H20"
            stroke="#56699d"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <g opacity={1 - paid}>
            <rect
              x="-42"
              y="-67"
              width="84"
              height="102"
              rx="20"
              fill="#aac1ff"
            />
            <rect
              x="-32"
              y="-48"
              width="64"
              height="36"
              rx="8"
              fill="#263865"
            />
            <circle cx="-24" cy="13" r="8" fill="#fff2ad" />
            <circle cx="24" cy="13" r="8" fill="#fff2ad" />
            <path
              d="M-22 34L-42 62M22 34L42 62M-33 50H33"
              stroke="#aac1ff"
              strokeWidth="7"
            />
            <g opacity={reply} transform="translate(32 43)">
              <circle r="34" fill={electric} />
              <path
                d="M-16 0L-3 12 18-12"
                stroke="#0d2e47"
                strokeWidth="7"
                fill="none"
              />
            </g>
          </g>
          <g opacity={paid}>{ticket(0, 0, 0.73, 1)}</g>
        </g>
        <g transform={pos(1095 + fail * 5 * sin(t * 54), 340)}>
          <circle
            r={185 + 18 * sin(t * 3)}
            fill={good ? 'url(#energy)' : 'url(#heat)'}
            opacity=".32"
          />
          {all(3, (i) => (
            <g key={i} transform={pos(0, i * 79 - 79)}>
              <rect
                x="-99"
                y="-32"
                width="198"
                height="65"
                rx="16"
                stroke="#8599df"
                strokeWidth="3"
                fill="url(#rack)"
              />
              {all(7, (k) => (
                <rect
                  key={k}
                  x={-74 + k * 13}
                  y="-12"
                  width="6"
                  height="24"
                  rx="3"
                  fill="#111d3c"
                />
              ))}
              <circle
                cx="61"
                r="12"
                fill={glow}
                opacity={good || 0.6 + 0.4 * sin(t * 6 + i)}
              />
            </g>
          ))}
          <g opacity={fail}>
            <circle r="65" fill="#f9686e" />
            <path
              d="M-23-23L23 23M23-23L-23 23"
              stroke="#421933"
              strokeWidth="14"
              strokeLinecap="round"
            />
          </g>
        </g>
        {packet(a1, 1 - ramp(b, 1, 1.11), electric)}
        {packet(
          1 - ramp(b, 1.17, 1.86),
          pulse(b, 1.06, 1.98),
          '#ff736d',
          'error',
        )}
        {packet(a2, pulse(b, 2.71, 3.35), electric)}
        {packet(
          1 - ramp(b, 3.38, 3.88),
          pulse(b, 3.27, 3.98),
          '#ff736d',
          'error',
        )}
        {packet(a3, pulse(b, 4.34, 5.09), electric)}
        {packet(1 - reply, pulse(b, 4.96, 5.61), electric, 'ok')}
        <g opacity={1 - focus} transform="translate(640 588)">
          {all(2, (i) => (
            <g key={i} transform={pos(i * 98 - 49, 0)}>
              <circle r="35" fill="#121832" stroke="#7182c3" strokeWidth="4" />
              <g opacity={1 - ramp(b, i ? 4.43 : 2.79, i ? 4.65 : 3)}>
                <circle r="27" fill={electric} />
                <path
                  d="M11 8A14 14 0 1 1 11-9L16-15V0H2L6-5"
                  fill="none"
                  stroke="#114656"
                  strokeWidth="4"
                />
              </g>
            </g>
          ))}
        </g>
        {packet(payment, pulse(b, 6.06, 6.41), yellow, 'ticket')}
        {packet(
          1 - ramp(b, 6.34, 6.51) * 0.47,
          pulse(b, 6.32, 6.57),
          '#ff736d',
          'error',
        )}
        {packet(duplicate, pulse(b, 6.57, 6.9), yellow, 'ticket')}
        <g
          transform={pos(1072, 132, 1 + 0.12 * sin(PI * duplicate))}
          opacity={ramp(b, 6.28, 6.38)}
        >
          {ticket(0, 0, 1, 1)}
          <g opacity={ramp(b, 6.84, 6.94)}>
            <circle cx="66" cy="28" r="27" fill={electric} />
            <path
              d="M53 28L64 39 82 18"
              fill="none"
              stroke="#103244"
              strokeWidth="6"
            />
          </g>
        </g>
      </g>
    </g>
  );
}
