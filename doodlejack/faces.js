// The players' doodled faces. A face is four numbers: body, colour, eyes, mouth.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  const C = ['#e8352b', '#63c8ff', '#8fdc5a', '#ff86b8', '#ff8a1f', '#b58bff', '#ffffff', '#ffd94f', '#3fc8b4', '#f6c79b'];
  const S = 'stroke="#17206b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"', L = `fill="none" ${S}`, dot = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#17206b"/>`;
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
    `<path d="M22 40h56v12q-14 8-26-2-12 10-30 2Z" fill="#17206b"/><circle cx="37" cy="47" r="4" fill="#fff"/><circle cx="64" cy="47" r="4" fill="#fff"/>`,
    dot(38, 48) + dot(63, 48) + `<path d="M28 36l17 6M73 36l-17 6" ${L}/>`,
  ];
  const MOUTH = [
    `<path d="M38 65q12 12 25 0" ${L}/>`, `<path d="M38 62h25q-2 16-13 16T38 62Z" fill="#17206b"/><path d="M45 74q5-4 10 0" stroke="#e8352b" stroke-width="5"/>`,
    `<circle cx="50" cy="68" r="6" fill="#17206b"/>`, `<path d="M38 68q6-7 12 0t13 0" ${L}/>`, `<path d="M40 70q12-9 22 0" ${L}/>`,
    `<path d="M37 64h27M52 64v9h7v-9" ${L}/>`,
  ];
  const at = (a, i) => a[Math.abs(i | 0) % a.length];
  DJ.face = (av = [0, 0, 0, 0]) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${at(BODY, av[0])}" fill="${at(C, av[1])}" ${S}/>${at(EYES, av[2])}${at(MOUTH, av[3])}</svg>`;
  DJ.newFace = () => [BODY, C, EYES, MOUTH].map(a => Math.floor(Math.random() * a.length));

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
    love: icon('<path d="M20 33C6 23 5 16 8 11s10-4 12 2c2-6 9-7 12-2s2 12-12 22Z"/>'), lol: icon('<circle cx="20" cy="20" r="15"/><path d="M11 17l5 2-5 2M29 17l-5 2 5 2M13 25h14q-2 7-7 7t-7-7Z"/>'),
  };
}
