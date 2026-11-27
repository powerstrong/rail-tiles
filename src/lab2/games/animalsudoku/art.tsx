/** Ten animal friends drawn as small SVG faces (no image files). viewBox 0 0 100 100. */
export interface AnimalArt {
  name: string;
  /** Main colour, also used for pencil dots and highlights. */
  color: string;
}

export const ANIMALS: readonly AnimalArt[] = [
  { name: '고양이', color: '#f29a4a' },
  { name: '강아지', color: '#b9824f' },
  { name: '토끼', color: '#c9bfd6' },
  { name: '병아리', color: '#f7c928' },
  { name: '개구리', color: '#5fb84a' },
  { name: '펭귄', color: '#34456e' },
  { name: '돼지', color: '#f7a8b8' },
  { name: '판다', color: '#2b2b2b' },
  { name: '코알라', color: '#9aa3ad' },
  { name: '사자', color: '#e0912b' },
];

const OUT = '#3b2a20';
const eyes = (y: number, dx = 15, r = 5.5) => (
  <>
    <circle cx={50 - dx} cy={y} r={r} fill={OUT} />
    <circle cx={50 + dx} cy={y} r={r} fill={OUT} />
    <circle cx={50 - dx + 1.8} cy={y - 2} r={1.8} fill="#fff" />
    <circle cx={50 + dx + 1.8} cy={y - 2} r={1.8} fill="#fff" />
  </>
);
const cheeks = (y: number, dx = 25, fill = '#ff8fa3') => (
  <>
    <ellipse cx={50 - dx} cy={y} rx={6} ry={4} fill={fill} opacity={0.65} />
    <ellipse cx={50 + dx} cy={y} rx={6} ry={4} fill={fill} opacity={0.65} />
  </>
);
const smile = (y: number, w = 7) => <path d={`M${50 - w} ${y} q${w / 2} ${w * 0.7} ${w} 0 q${w / 2} ${w * 0.7} ${w} 0`} fill="none" stroke={OUT} strokeWidth={2.6} strokeLinecap="round" />;

function Cat() {
  return (
    <>
      <path d="M18 44 L22 10 L44 28 Z" fill="#f29a4a" stroke="#c96f22" strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M82 44 L78 10 L56 28 Z" fill="#f29a4a" stroke="#c96f22" strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M24 34 L26 19 L37 28 Z" fill="#ffc1c8" />
      <path d="M76 34 L74 19 L63 28 Z" fill="#ffc1c8" />
      <ellipse cx={50} cy={57} rx={37} ry={33} fill="#f29a4a" stroke="#c96f22" strokeWidth={2.5} />
      <path d="M38 30 q4 6 0 10 M50 27 v11 M62 30 q-4 6 0 10" stroke="#d9772b" strokeWidth={3} fill="none" strokeLinecap="round" />
      {eyes(55)}
      <path d="M46 63 h8 l-4 4 z" fill="#ff7a8a" />
      {smile(68, 6)}
      <path d="M14 60 h16 M14 68 l16 -3 M86 60 h-16 M86 68 l-16 -3" stroke="#7a4a22" strokeWidth={1.8} strokeLinecap="round" />
      {cheeks(66, 24)}
    </>
  );
}

function Dog() {
  return (
    <>
      <ellipse cx={50} cy={54} rx={35} ry={34} fill="#d8a46c" stroke="#a06a3a" strokeWidth={2.5} />
      <path d="M20 26 q-14 10 -8 38 q10 4 16 -6 q-2 -20 4 -30 z" fill="#7a4b2a" />
      <path d="M80 26 q14 10 8 38 q-10 4 -16 -6 q2 -20 -4 -30 z" fill="#7a4b2a" />
      <ellipse cx={64} cy={44} rx={10} ry={9} fill="#b07a46" opacity={0.7} />
      {eyes(48, 14)}
      <ellipse cx={50} cy={68} rx={17} ry={13} fill="#f6e2c6" />
      <ellipse cx={50} cy={62} rx={7} ry={5} fill={OUT} />
      {smile(71, 6)}
      <path d="M50 74 q0 8 5 8 q5 0 4 -7" fill="#ff7a8a" />
      {cheeks(64, 27)}
    </>
  );
}

function Rabbit() {
  return (
    <>
      <ellipse cx={36} cy={22} rx={9} ry={22} fill="#f7f4fa" stroke="#a89cb8" strokeWidth={2.5} transform="rotate(-10 36 22)" />
      <ellipse cx={64} cy={22} rx={9} ry={22} fill="#f7f4fa" stroke="#a89cb8" strokeWidth={2.5} transform="rotate(10 64 22)" />
      <ellipse cx={36} cy={24} rx={4} ry={15} fill="#ffb3c1" transform="rotate(-10 36 24)" />
      <ellipse cx={64} cy={24} rx={4} ry={15} fill="#ffb3c1" transform="rotate(10 64 24)" />
      <ellipse cx={50} cy={62} rx={34} ry={30} fill="#f7f4fa" stroke="#a89cb8" strokeWidth={2.5} />
      {eyes(58, 14)}
      <ellipse cx={50} cy={67} rx={4.5} ry={3.5} fill="#ff7a8a" />
      <path d="M50 70 v4 M44 76 q6 4 12 0" stroke={OUT} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      {cheeks(70, 24)}
    </>
  );
}

function Chick() {
  return (
    <>
      <path d="M44 16 q4 -10 8 0 q4 -9 7 1" fill="#f7c928" stroke="#d6a10e" strokeWidth={2.5} strokeLinecap="round" />
      <circle cx={50} cy={56} r={38} fill="#ffd93d" stroke="#d6a10e" strokeWidth={2.5} />
      <path d="M15 64 q-8 -2 -6 -12 q8 -2 12 6" fill="#f7c928" stroke="#d6a10e" strokeWidth={2} />
      <path d="M85 64 q8 -2 6 -12 q-8 -2 -12 6" fill="#f7c928" stroke="#d6a10e" strokeWidth={2} />
      {eyes(50, 14)}
      <path d="M40 60 L60 60 L50 72 Z" fill="#ff8a2a" stroke="#d9661a" strokeWidth={2} strokeLinejoin="round" />
      <path d="M40 60 L60 60" stroke="#d9661a" strokeWidth={2} />
      {cheeks(64, 26)}
    </>
  );
}

function Frog() {
  return (
    <>
      <ellipse cx={50} cy={60} rx={40} ry={30} fill="#6cc24a" stroke="#3f8f2a" strokeWidth={2.5} />
      <circle cx={30} cy={30} r={15} fill="#6cc24a" stroke="#3f8f2a" strokeWidth={2.5} />
      <circle cx={70} cy={30} r={15} fill="#6cc24a" stroke="#3f8f2a" strokeWidth={2.5} />
      <circle cx={30} cy={30} r={9} fill="#fff" />
      <circle cx={70} cy={30} r={9} fill="#fff" />
      <circle cx={31} cy={31} r={5.5} fill={OUT} />
      <circle cx={71} cy={31} r={5.5} fill={OUT} />
      <circle cx={33} cy={29} r={1.8} fill="#fff" />
      <circle cx={73} cy={29} r={1.8} fill="#fff" />
      <path d="M28 64 q22 18 44 0" fill="none" stroke={OUT} strokeWidth={3} strokeLinecap="round" />
      <circle cx={44} cy={52} r={1.8} fill="#2d6b1e" />
      <circle cx={56} cy={52} r={1.8} fill="#2d6b1e" />
      {cheeks(62, 30)}
    </>
  );
}

function Penguin() {
  return (
    <>
      <ellipse cx={50} cy={54} rx={38} ry={37} fill="#34456e" stroke="#1d2744" strokeWidth={2.5} />
      <path d="M50 36 q-10 -12 -24 -2 q-10 12 -4 30 q8 22 28 22 q20 0 28 -22 q6 -18 -4 -30 q-14 -10 -24 2 z" fill="#fbfbff" />
      {eyes(52, 13)}
      <path d="M41 62 L59 62 L50 71 Z" fill="#ff9f1c" stroke="#d97a06" strokeWidth={2} strokeLinejoin="round" />
      {cheeks(66, 24)}
    </>
  );
}

function Pig() {
  return (
    <>
      <path d="M16 36 L20 10 L40 24 Z" fill="#f7a8b8" stroke="#d9748b" strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M84 36 L80 10 L60 24 Z" fill="#f7a8b8" stroke="#d9748b" strokeWidth={2.5} strokeLinejoin="round" />
      <ellipse cx={50} cy={56} rx={38} ry={34} fill="#ffc4d0" stroke="#d9748b" strokeWidth={2.5} />
      {eyes(46, 15)}
      <ellipse cx={50} cy={64} rx={15} ry={11} fill="#f58ea6" stroke="#d9748b" strokeWidth={2.2} />
      <ellipse cx={45} cy={64} rx={2.8} ry={4} fill="#a8475e" />
      <ellipse cx={55} cy={64} rx={2.8} ry={4} fill="#a8475e" />
      {smile(80, 5)}
      {cheeks(62, 29, '#ff6f8f')}
    </>
  );
}

function Panda() {
  return (
    <>
      <circle cx={22} cy={24} r={13} fill="#2b2b2b" />
      <circle cx={78} cy={24} r={13} fill="#2b2b2b" />
      <ellipse cx={50} cy={56} rx={38} ry={35} fill="#ffffff" stroke="#3a3a3a" strokeWidth={2.5} />
      <ellipse cx={34} cy={52} rx={10} ry={13} fill="#2b2b2b" transform="rotate(25 34 52)" />
      <ellipse cx={66} cy={52} rx={10} ry={13} fill="#2b2b2b" transform="rotate(-25 66 52)" />
      <circle cx={35} cy={51} r={4.5} fill="#fff" />
      <circle cx={65} cy={51} r={4.5} fill="#fff" />
      <circle cx={36} cy={51} r={2.6} fill="#2b2b2b" />
      <circle cx={66} cy={51} r={2.6} fill="#2b2b2b" />
      <ellipse cx={50} cy={66} rx={6} ry={4.5} fill="#2b2b2b" />
      {smile(72, 6)}
      {cheeks(70, 27)}
    </>
  );
}

function Koala() {
  return (
    <>
      <circle cx={18} cy={36} r={17} fill="#9aa3ad" stroke="#6f7883" strokeWidth={2.5} />
      <circle cx={82} cy={36} r={17} fill="#9aa3ad" stroke="#6f7883" strokeWidth={2.5} />
      <circle cx={18} cy={36} r={10} fill="#f1e6ea" />
      <circle cx={82} cy={36} r={10} fill="#f1e6ea" />
      <ellipse cx={50} cy={58} rx={34} ry={32} fill="#b4bcc5" stroke="#6f7883" strokeWidth={2.5} />
      {eyes(50, 15, 5)}
      <ellipse cx={50} cy={64} rx={9} ry={12} fill="#3b3f4a" />
      <ellipse cx={47} cy={59} rx={2.5} ry={3.5} fill="#fff" opacity={0.6} />
      {smile(80, 5)}
      {cheeks(68, 24)}
    </>
  );
}

function Lion() {
  const mane = Array.from({ length: 12 }, (_, k) => {
    const t = (k / 12) * Math.PI * 2;
    return <circle key={k} cx={50 + 36 * Math.cos(t)} cy={52 + 36 * Math.sin(t)} r={13} fill="#d9781f" />;
  });
  return (
    <>
      {mane}
      <circle cx={50} cy={52} r={36} fill="#d9781f" />
      <circle cx={30} cy={28} r={7} fill="#f7c86a" stroke="#b8771f" strokeWidth={2} />
      <circle cx={70} cy={28} r={7} fill="#f7c86a" stroke="#b8771f" strokeWidth={2} />
      <circle cx={50} cy={54} r={27} fill="#f7c86a" stroke="#b8771f" strokeWidth={2.2} />
      {eyes(49, 11, 4.8)}
      <path d="M44 58 h12 l-6 6 z" fill="#7a3f1a" />
      <path d="M50 64 v4 M43 70 q7 5 14 0" stroke={OUT} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      {cheeks(63, 18, '#ff8a6a')}
    </>
  );
}

const DRAW = [Cat, Dog, Rabbit, Chick, Frog, Penguin, Pig, Panda, Koala, Lion];

/** One animal face. `art` indexes ANIMALS. */
export function AnimalFace({ art, className }: { art: number; className?: string }) {
  const Draw = DRAW[art];
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden focusable="false">
      <Draw />
    </svg>
  );
}
