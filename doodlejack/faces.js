// The players' doodled faces. A face is six numbers: body, colour, eyes, mouth, hat, and a costume (0 for none).
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const C = ['#e8352b', '#63c8ff', '#8fdc5a', '#ff86b8', '#ff8a1f', '#b58bff', '#ffffff', '#ffd94f', '#3fc8b4', '#f6c79b', '#a8b0bd', '#c96f4a'];
  const S = 'stroke="#14211e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"', L = `fill="none" ${S}`, dot = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#14211e"/>`;
  const eye = (x, y) => `<circle cx="${x}" cy="${y}" r="11" fill="#fff" ${S}/>`;
  const BODY = [
    'M18 54C14 24 38 10 54 12c24 2 34 22 31 44-2 22-14 32-34 32S20 76 18 54Z',
    'M20 88V44c0-20 14-32 30-32s31 12 31 32v44l-11-8-10 8-10-8-10 8-10-8Z',
    'M16 30 26 10l14 12h20L74 10l10 20c6 34-8 57-34 57S10 64 16 30Z',
    'M22 24c10-10 48-12 57-1 8 10 8 46-1 55-10 9-47 9-56-1-8-10-9-43 0-53Z',
    'M50 8c10 14 38 28 36 52-2 18-16 28-36 28S16 78 14 60C12 36 40 22 50 8Z',
    'M12 60c-4-16 10-22 14-22 0-18 14-26 26-26 14 0 24 10 24 24 8 0 16 8 13 24-3 18-18 28-38 28S16 78 12 60Z',
  ];
  const EYES = [
    dot(38, 46) + dot(63, 46), eye(37, 45) + eye(64, 45) + dot(39, 46) + dot(66, 46),
    `<path d="M30 47q8-9 15 0M56 47q8-9 15 0" ${L}/>`, eye(50, 44) + dot(52, 45, 6),
    `<path d="M22 40h56v12q-14 8-26-2-12 10-30 2Z" fill="#14211e"/><circle cx="37" cy="47" r="4" fill="#fff"/><circle cx="64" cy="47" r="4" fill="#fff"/>`,
    dot(38, 48) + dot(63, 48) + `<path d="M28 36l17 6M73 36l-17 6" ${L}/>`,
    `<circle cx="36" cy="47" r="12" fill="#fff" ${S}/><circle cx="65" cy="47" r="12" fill="#fff" ${S}/><path d="M48 46h5" ${L}/>` + dot(37, 48, 4) + dot(64, 48, 4),
    `<path d="M29 47h17M56 47h17" ${L}/>` + dot(41, 50, 4) + dot(68, 50, 4), dot(37, 47) + `<path d="M56 48q8-8 16 0" ${L}/>`,
  ];
  const MOUTH = [
    `<path d="M38 65q12 12 25 0" ${L}/>`, `<path d="M38 62h25q-2 16-13 16T38 62Z" fill="#14211e"/><path d="M45 74q5-4 10 0" stroke="#e8352b" stroke-width="5"/>`,
    `<circle cx="50" cy="68" r="6" fill="#14211e"/>`, `<path d="M38 68q6-7 12 0t13 0" ${L}/>`, `<path d="M40 70q12-9 22 0" ${L}/>`,
    `<path d="M37 64h27M52 64v9h7v-9" ${L}/>`,
    `<path d="M40 66q14 6 24-5" ${L}/>`, `<path d="M36 63h29v11H36Z" fill="#fff" ${S}/><path d="M36 68h29M46 63v11M55 63v11" stroke="#14211e" stroke-width="3"/>`, `<path d="M27 64q11-9 23 0 12-9 23 0-11 9-23 2-12 7-23-2Z" fill="#14211e"/>`,
  ];
  const HATS = ['',
    `<path d="M20 22q2-26 31-26t29 26Z" fill="#e8352b" ${S}/><path d="M74 22q18 0 24 7-20 4-42-5" fill="#e8352b" ${S}/>`,
    `<path d="M18 24q2-28 32-28t32 28Z" fill="#3b6fe0" ${S}/><path d="M14 18h72v11H14Z" fill="#fff" ${S}/><circle cx="50" cy="-6" r="6" fill="#fff" ${S}/>`,
    `<path d="M24 20 20-6l16 11L50-10 64 5 80-6l-4 26Z" fill="#ffc93c" ${S}/>`,
    `<path d="M14 48C10 6 32-2 50-2s40 8 36 50" ${L}/><path d="M6 40h13v24H6ZM81 40h13v24H81Z" fill="#14211e" ${S}/>`,
    `<path d="M30 14V-12h40v26Z" fill="#14211e" ${S}/><path d="M16 15h68" stroke="#14211e" stroke-width="9" stroke-linecap="round"/><path d="M32 5h36" stroke="#e8352b" stroke-width="6"/>`,
    `<path d="M50 12Q46-2 34-6M50 12Q56-8 70-8" ${L}/><circle cx="33" cy="-7" r="5" fill="#ffc93c" ${S}/><circle cx="71" cy="-8" r="5" fill="#ffc93c" ${S}/>`,
  ];
  // Costumes: film and series types that people know at a glance, all drawn for this game. None is a real character or actor.
  // [name, group, the face under it: body, colour, eyes, mouth, then what goes behind it and what goes in front]
  const T = 'stroke="#14211e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"', shape = (d, f) => `<path d="${d}" fill="${f}" ${T}/>`, line = (d, w = 4, c = '#14211e') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ball = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${T}/>`, flat = (d, f) => `<path d="${d}" fill="${f}"/>`;
  const K = '#14211e', RED = '#e8352b', GOLD = '#ffc93c', BOLT = 'l-9 14h8l-5 13 16-18h-9l6-9Z';
  const COSTUMES = [
    ['Caped hero', 'Superheroes', 3, 1, 0, 6, shape('M20 60Q-4 78 0 98L30 92 50 98 70 92 100 98Q104 78 80 60Z', RED), flat('M24 26Q30 6 52 8 76 8 78 28 62 16 50 20q8 4 4 10-6-8-14-8-8 0-16 4Z', K) + shape('M50 72 62 78 58 90H42L38 78Z', GOLD) + line('M45 79h10M50 79v7')],
    ['Masked heroine', 'Superheroes', 0, 9, 0, 0, shape('M22 20Q-2 40 6 92q12 2 20-8V30M78 20q24 20 16 72-12 2-20-8V30', '#8a3fd1'), shape('M18 34Q50 22 84 34 86 56 66 58 56 58 51 50 46 58 34 58 16 56 18 34Z', '#8a3fd1') + ball(37, 46, 7, '#fff') + ball(65, 46, 7, '#fff') + dot(38, 47, 3) + dot(66, 47, 3) + shape('M20 24Q50 0 82 24L74 27 58 20 51 8 44 20 28 27Z', GOLD)],
    ['Thunder god', 'Superheroes', 3, 9, 5, 6, flat('M16 22Q4 60 12 86L28 80V20M84 22q12 38 4 64L72 80V20', '#f2b632'), shape('M28 66Q50 96 74 66 72 94 51 97 30 94 28 66Z', '#f2b632') + line('M42 76q9 5 18 0') + shape('M14 20Q4 18 6 8 6-2 18-1 24-14 40-9 56-20 66-7 82-10 86 3 98 8 92 18 88 24 78 22Z', '#dfe7f2') + `<path d="M54 12${BOLT}" fill="${GOLD}" ${T} stroke-width="3"/>`],
    ['Armoured genius', 'Superheroes', 3, 4, 0, 5, '', shape('M30 30H70L74 58 64 80H38L27 58Z', '#dfe7f2') + shape('M32 43 46 47 45 52 33 50ZM69 43 55 47 56 52 68 50Z', '#c9f4ff') + line('M42 67h18M50 10v18M18 52h8M75 52h9') + ball(51, 90, 7, '#c9f4ff')],
    ['Angry giant', 'Superheroes', 3, 5, 5, 7, '', flat('M18 30Q14 4 30 10 36-4 46 6 58-6 66 7 82 0 84 30 76 20 68 26 58 18 50 25 40 17 34 26 26 20 18 30Z', K) + line('M27 37 46 44M75 37 56 44', 7) + shape('M20 86 28 78 38 88 50 80 62 88 74 78 82 86 76 98H26Z', '#ff8a1f')],
    ['Night guardian', 'Superheroes', 0, 9, 7, 5, shape('M22 56Q-2 74 2 98 14 90 26 97 38 90 50 97 62 90 74 97 86 90 98 98 102 74 78 56Z', '#2b3340'), `<path d="M16 58Q10 10 50 8 92 10 86 58L74 55Q66 62 51 56 36 62 27 55Z" fill="#2b3340" ${T}/>` + flat('M30 42 46 47 44 53Q32 53 30 42ZM72 42 56 47 58 53Q70 53 72 42Z', '#fff') + ball(51, 24, 6, GOLD)],
    ['Trickster god', 'Superheroes', 4, 9, 7, 6, shape('M26 22Q-6 14 8-16 14 4 36 8M74 22q32-8 18-38-6 20-28 24', GOLD), shape('M20 38Q20 4 50 2 80 4 80 38L66 30 50 40 34 30Z', '#b3240f') + shape('M43 20 50 10 57 20 50 30Z', GOLD)],
    ['Chemistry teacher', 'Hit series', 0, 7, 6, 4, '', shape('M20 28Q20 8 50 8 80 8 82 28 50 18 20 28Z', '#1f9d49') + ball(39, 17, 8, '#c9f4ff') + ball(62, 17, 8, '#c9f4ff') + line('M34 63q8-6 17-1 9-5 17 1', 7, '#8a5230') + shape('M80 62h12v10l10 20H70l10-20Z', '#c9f4ff') + flat('M76 82h20l4 8H72Z', '#63c8ff') + line('M78 62h16')],
    ['Dragon queen', 'Hit series', 0, 9, 0, 6, shape('M24 14Q-4 34 4 94 14 98 24 90V40M76 14q28 20 20 80-10 4-20-4V40', '#f3f0e4') + line('M6 56l14 6M6 72l14 6M94 56l-14 6M94 72l-14 6'), shape('M18 34Q22 8 50 9 80 8 84 34 70 18 50 18 30 18 18 34Z', '#f3f0e4') + shape('M40 10Q38-8 54-12L60-20 64-11 74-8 66-2Q64 8 68 12Z', RED) + shape('M44 2Q26-2 24-16 38-14 50-4Z', '#b3240f') + dot(63, -7, 2.5)],
    ['Northern swordsman', 'Hit series', 0, 9, 7, 4, `<path d="M84 98V22" stroke="${K}" stroke-width="13"/><path d="M84 96V24" stroke="#dfe7f2" stroke-width="6"/>` + line('M72 24h24M84 24V8', 7), flat('M16 60Q6 20 26 12 50-4 76 12 96 20 86 60 82 46 78 34 66 34 58 22 46 34 26 32 20 46 16 60Z', K) + flat('M30 66Q50 60 72 66 72 88 51 90 30 88 30 66Z', K) + line('M42 74q9-5 18 0', 4, '#fff') + shape('M8 98Q6 82 20 84 24 76 34 84 42 78 50 86 58 78 66 84 78 76 82 84 96 82 94 98Z', '#6b5a49')],
    ['Monster-hunting kid', 'Hit series', 3, 13, 1, 1, '', flat('M18 40Q12 22 24 18H78q12 4 8 22-6-8-12-10H30q-8 2-12 10Z', '#8a5230') + shape('M20 24Q20-6 50-6 80-6 82 24Z', '#1f4be0') + shape('M34 24Q34-4 50-6 68-4 68 24Z', '#fff') + shape('M16 24H86Q98 25 98 32 54 36 16 24Z', RED) + shape('M84 66h13v26H84Z', '#4c5160') + line('M94 66V48M87 73h7') + ball(90, 84, 2, GOLD)],
    ['Filmy hero', 'Bollywood', 0, 9, 0, 6, '', flat('M18 36Q8 2 36 6 60-14 84 4 96 14 84 36 78 24 72 20 50 26 34 18 24 22 18 36Z', K) + shape('M24 39H48V50Q46 58 36 58 26 58 24 50ZM54 39H78V50Q76 58 66 58 56 58 54 50Z', K) + line('M46 43h10') + line('M30 45l5 6M60 45l5 6', 3, '#fff') + shape('M20 78Q50 94 82 78L84 88Q66 96 60 94L64 104 50 100 46 94Q30 96 18 88Z', RED)],
    ['Dancing queen', 'Bollywood', 4, 11, 2, 0, flat('M24 18Q-4 40 10 92L30 88V30M76 18q28 22 14 74L70 88V30', K), flat('M18 42Q20 8 50 6 80 8 84 42 74 22 50 14 28 22 18 42Z', K) + line('M50 8v14', 4, GOLD) + ball(50, 25, 5, GOLD) + ball(50, 36, 2, RED) + ball(15, 62, 5, GOLD) + ball(86, 62, 5, GOLD) + shape('M9 70h12l3 9H6ZM80 70h12l3 9H77Z', GOLD) + line('M42 66q8 7 16 0', 6, RED)],
    ['The don', 'Bollywood', 3, 9, 7, 6, '', flat('M18 34Q14 8 50 7 88 8 84 34 78 22 66 18L36 18Q24 22 18 34Z', K) + line('M34 63q8-5 17 0 9-5 17 0', 6) + shape('M12 98 18 80 36 78 50 94 64 78 82 80 90 98Z', '#fff') + shape('M45 86H56L59 100H42Z', RED) + ball(22, 90, 3, RED)],
    ['Supercop', 'Bollywood', 3, 11, 0, 5, '', shape('M12 18Q14-6 50-8 88-6 90 18L80 26H22Z', '#c2a15b') + shape('M20 22H82V32Q50 26 20 32Z', '#6b4a2b') + shape('M50-4 58 2 56 14 50 18 44 14 42 2Z', GOLD) + shape('M26 40H48Q48 57 37 57 26 57 26 40ZM54 40H76Q76 57 65 57 54 57 54 40Z', '#3c5a50') + line('M46 43h10') + flat('M28 70Q34 58 51 63 68 58 74 70 62 74 51 69 40 74 28 70Z', K)],
    ['Daku', 'Bollywood', 0, 9, 5, 5, '', shape('M12 34Q2 6 30 0 50-14 74 0 100 8 88 34 50 20 12 34Z', '#ff8a1f') + line('M20 28Q40 0 74 2M36 23Q56 6 86 14') + line('M50 26v13', 6, RED) + `<path d="M51 65Q40 58 28 66 16 72 14 58M51 65q11-7 23 1 12 6 14-8" fill="none" ${T} stroke-width="8"/>` + ball(13, 72, 4, GOLD) + ball(88, 72, 4, GOLD)],
    ['Film dadi', 'Bollywood', 3, 11, 6, 0, ball(50, 0, 13, '#eef1f4') + shape('M20 24Q-4 50 4 98H96Q104 50 80 24Z', '#ffd9ec'), shape('M18 36Q18 8 50 8 84 8 84 36 68 20 51 20 34 20 18 36Z', '#eef1f4') + line('M51 9v10') + ball(51, 31, 2.5, RED) + line('M18 36Q18 8 50 8 84 8 84 36', 4)],
    ['Detective', 'Adventure', 0, 13, 7, 6, '', shape('M22 18Q22-14 40-10 50-4 62-10 80-14 80 18Z', '#a87c4f') + shape('M2 24Q50 6 100 24 96 34 50 30 4 34 2 24Z', '#a87c4f') + line('M23 14Q50 6 79 14', 6) + `<circle cx="82" cy="70" r="13" fill="#c9f4ff99" ${T}/>` + line('M91 80 100 92', 7)],
    ['Cowboy', 'Adventure', 0, 4, 0, 6, '', shape('M26 16Q24-12 40-8 50 0 60-8 78-12 76 16Z', '#8a5230') + shape('M-2 10Q14 26 50 20 86 26 104 10 98 34 50 32 4 34-2 10Z', '#8a5230') + shape('M18 74Q50 88 84 74L72 90 50 102 30 90Z', RED) + ball(40, 88, 1.5, '#fff') + ball(60, 87, 1.5, '#fff')],
    ['Pirate', 'Adventure', 0, 9, 0, 1, '', shape('M4 24Q14-10 50-12 88-10 98 24 74 16 50 24 28 16 4 24Z', K) + ball(50, 3, 7, '#fff') + line('M41 13l18 6M59 13l-18 6', 4, '#fff') + shape('M52 40H76V50Q74 58 64 58 54 58 52 50Z', K) + line('M22 30 54 42M76 42 84 38') + ball(14, 64, 5, GOLD)],
    ['Wizard', 'Adventure', 0, 9, 6, 6, '', shape('M24 60Q36 56 50 64 66 56 78 60 84 92 50 104 18 92 24 60Z', '#eef1f4') + line('M42 72q9 5 18 0') + shape('M18 22 46-26 60-14 84 22Z', '#3b46c4') + shape('M4 24Q50 8 98 24 94 34 50 30 8 34 4 24Z', '#3b46c4') + shape('M48-6 51 1 58 2 53 6 54 13 48 9 42 13 43 6 38 2 45 1Z', GOLD)],
    ['Vampire', 'Adventure', 0, 6, 7, 6, shape('M14 98Q-6 62 8 40L34 60H68L94 40Q108 62 88 98Z', RED), flat('M17 40Q12 8 50 8 90 8 85 40 76 26 64 24L51 38 38 24Q26 26 17 40Z', K) + flat('M42 68l3 9 4-8ZM56 67l3 9 3-10Z', '#fff') + line('M42 68l3 9 4-8M56 67l3 9 3-10', 3)],
    ['Alien', 4, 4, 2, 0, 2, '', shape('M22 42Q46 40 46 60 24 62 22 42ZM80 42Q56 40 56 60 78 62 80 42Z', K) + ball(31, 48, 2, '#fff') + ball(71, 48, 2, '#fff') + line('M50 9V-8') + ball(50, -10, 6, '#ff86b8')],
    ['Zombie', 9, 3, 2, 1, 7, '', flat('M18 30Q20 4 34 12L42 4 50 13 62 3 66 14 82 10 84 30 70 22 62 28 52 20 42 28 32 21Z', '#4c3a57') + line('M66 24 80 38M69 34l7-7M73 39l7-7', 3) + shape('M18 82 30 88 38 80 50 90 60 82 72 90 84 80 78 98H24Z', '#8a5230')],
    ['Dragon', 15, 0, 0, 1, 7, shape('M22 60Q-10 44-8 20 8 30 14 26 16 38 26 36M80 60q30-16 28-40-14 10-20 6-4 12-12 10', '#ff8a1f'), shape('M26 18 18-10 40 10ZM76 18 84-10 62 10Z', GOLD) + shape('M42 10 50-6 58 10Z', '#ff8a1f') + dot(46, 58, 2.5) + dot(56, 58, 2.5)],
    ['Golden star', 22, 0, 7, 0, 1, shape('M50-26 64 14 106 16 74 44 84 88 50 66 16 88 26 44-6 16 36 14Z', GOLD), shape('M37 34 41 42 49 43 43 49 45 57 37 53 29 57 31 49 25 43 33 42ZM65 34 69 42 77 43 71 49 73 57 65 53 57 57 59 49 53 43 61 42Z', '#ff86b8') + line('M48 46h6')],
  ];
  const need = g => typeof g === 'number' ? g : 0;
  const at = (a, i) => a[Math.abs(i | 0) % a.length];
  DJ.face = (av = [0, 0, 0, 0, 0, 0]) => { const c = COSTUMES[(av[5] | 0) - 1]; return `<svg viewBox="0 0 100 100" overflow="visible" aria-hidden="true">${c?.[6] || ''}<path d="${at(BODY, av[0])}" fill="${at(C, av[1])}" ${S}/>${at(EYES, av[2])}${at(MOUTH, av[3])}${c ? c[7] : at(HATS, av[4] || 0)}</svg>`; };
  // How many of each there are: shape, colour, eyes, mouth, hat.
  DJ.PARTS = [BODY, C, EYES, MOUTH, HATS].map(a => a.length);
  DJ.newFace = () => [...DJ.PARTS.map(n => Math.floor(Math.random() * n)), 0];
  // Everyone in the wardrobe. `need` is how many words you must get against the clock to win them, if any.
  DJ.CAST = COSTUMES.map(([name, group, ...look], i) => ({ name, group: need(group) ? 'Win these' : group, need: need(group), av: [...look.slice(0, 4), 0, i + 1] }));
  const free = () => { const all = DJ.CAST.filter(c => !c.need); return [...all[Math.floor(Math.random() * all.length)].av]; };
  DJ.anyone = free;
  DJ.botFace = () => Math.random() < 0.6 ? free() : [...DJ.PARTS.map(n => Math.floor(Math.random() * n)), 0];

  // Little pictures for the pranks and tools.
  const icon = d => `<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  DJ.icons = {
    marker: icon('<path d="M8 32 12 20 26 6l8 8-14 14Z"/><path d="M12 20l8 8" /><path d="M6 36h28" stroke-width="6"/>'),
    colour: icon('<circle cx="14" cy="15" r="8"/><circle cx="26" cy="15" r="8"/><circle cx="20" cy="26" r="8"/>'),
    flip: icon('<path d="M10 16a11 11 0 0 1 20 0M30 24a11 11 0 0 1-20 0"/><path d="M31 8v9h-9M9 32v-9h9"/>'),
    quake: icon('<path d="M4 22l6-10 6 18 6-22 6 20 4-9 4 3"/>'),
    ghost: icon('<path d="M10 34V17a10 10 0 0 1 20 0v17l-5-4-5 4-5-4Z"/><path d="M16 18v1M24 18v1"/>'),
    pen: icon('<path d="M8 32l3-10L27 6l7 7-16 16Z"/>'), fill: icon('<path d="M18 6 6 20l12 12 14-14Z"/><path d="M34 24c3 5 3 9 0 9s-3-4 0-9Z"/>'),
    undo: icon('<path d="M8 15h16a9 9 0 0 1 0 18H14"/><path d="M15 7l-8 8 8 8"/>'), wipe: icon('<path d="M9 12h22l-2 23H11ZM5 12h30M15 12V6h10v6"/>'),
    rub: icon('<path d="M13 33 5 25a3 3 0 0 1 0-4L21 5a3 3 0 0 1 4 0l9 9a3 3 0 0 1 0 4L19 33Z"/><path d="M13 13l13 13M12 34h22"/>'), link: icon('<path d="M17 23a7 7 0 0 0 10 0l6-6a7 7 0 0 0-10-10l-3 3M23 17a7 7 0 0 0-10 0l-6 6a7 7 0 0 0 10 10l3-3"/>'),
    love: icon('<path d="M20 33C6 23 5 16 8 11s10-4 12 2c2-6 9-7 12-2s2 12-12 22Z"/>'), lol: icon('<circle cx="20" cy="20" r="15"/><path d="M11 17l5 2-5 2M29 17l-5 2 5 2M13 25h14q-2 7-7 7t-7-7Z"/>'),
  };
}
