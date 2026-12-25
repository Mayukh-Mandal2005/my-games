// The players' doodled faces. A face is four numbers: body, colour, eyes, mouth.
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
  const at = (a, i) => a[Math.abs(i | 0) % a.length];
  DJ.face = (av = [0, 0, 0, 0, 0]) => `<svg viewBox="0 0 100 100" overflow="visible" aria-hidden="true"><path d="${at(BODY, av[0])}" fill="${at(C, av[1])}" ${S}/>${at(EYES, av[2])}${at(MOUTH, av[3])}${at(HATS, av[4] || 0)}</svg>`;
  // How many of each there are: shape, colour, eyes, mouth, hat.
  DJ.PARTS = [BODY, C, EYES, MOUTH, HATS].map(a => a.length);
  DJ.newFace = () => DJ.PARTS.map(n => Math.floor(Math.random() * n));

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
