// The players, drawn as SVG. An egg is five numbers: shell, pattern, eyes, mouth, hat.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const INK = '#3b1230', C = ['#fffaf2', '#ffb300', '#ff7a59', '#ff9db5', '#8b6be0', '#4f86ec', '#46b87a', '#c98a5a', '#f2d9b8', '#d63c8c', '#b9e04a', '#8a93a8', '#f7bd1c', '#ff5d6c', '#ff9a2e'];
  const L = (d, w = 4.5, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, dot = (x, y, r, c = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const SHAPE = 'M50 16C73 16 91 55 91 82c0 26-17 42-41 42S9 108 9 82C9 55 27 16 50 16Z';
  const P = 'rgba(59,18,48,.16)';
  const star = (x, y, r) => `<path d="${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; return (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); }).join('')}Z" fill="#ffd84a" stroke="${INK}" stroke-width="1.600" stroke-linejoin="round"/>`;
  const heart = (x, y) => `<path d="M${x} ${y + 7}c-11-7-8-14-3-14q3 0 3 3 0-3 3-3c5 0 8 7-3 14Z" fill="#e2402f" opacity=".75"/>`, bolt = (x, y) => `<path d="M${x + 3} ${y - 9}l-8 11h5l-3 9 9-12h-5Z" fill="#ffe14a" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/>`;
  // Shells that are more than one colour, by number.
  const SKIN = { 12: star(30, 40, 9) + star(72, 100, 7) + L('M20 70q2-22 14-36', 6, '#fff3b0'), 13: `<path d="M11 92q0 32 39 32t39-32q-39 18-78 0Z" fill="#46b87a"/><path d="M10 90q40 19 80 0" fill="none" stroke="#e8ffd6" stroke-width="5"/>` + dot(24, 56, 2.6) + dot(38, 36, 2.6) + dot(64, 36, 2.6) + dot(78, 56, 2.6), 14: Array.from({ length: 26 }, (_, i) => [16 + i * 37 % 70, 34 + i * 23 % 80, i]).filter(([x, y]) => ((x - 50) / 36) ** 2 + ((y - 78) / 42) ** 2 < 1).map(([x, y, i]) => dot(x, y, 2.6, i % 3 ? '#e87c0c' : '#ffc46b')).join('') };
  const PATTERN = ['', dot(27, 98, 7, P) + dot(44, 110, 5, P) + dot(72, 101, 8, P) + dot(76, 60, 5, P) + dot(33, 45, 5, P), L('M17 97q8-9 16 0t16 0 16 0 18-1', 6, '#8fd0f5') + L('M27 111q8-8 15 0t15 0 15-1', 6, '#8fd0f5'), L('M16 98 28 88l11 11 11-11 11 11 11-11 12 10', 6, P),
    dot(26, 62, 3, P) + dot(34, 38, 3, P) + dot(65, 36, 3, P) + dot(78, 68, 3, P) + dot(24, 92, 3, P) + dot(45, 113, 3, P) + dot(66, 108, 3, P) + dot(80, 92, 3, P), L('M30 34q20 9 40 0M24 45q26 11 52 0', 5, '#ffa9bd'),
    star(26, 56, 7) + star(70, 36, 6) + star(78, 74, 7) + star(28, 98, 6) + star(66, 107, 8), heart(27, 50) + heart(68, 34) + heart(78, 68) + heart(25, 92) + heart(62, 106), bolt(24, 50) + bolt(66, 28) + bolt(78, 72) + bolt(28, 92) + bolt(60, 100)];
  const EYES = [dot(36, 70, 5) + dot(64, 70, 5), dot(36, 69, 11, '#fff') + dot(64, 69, 11, '#fff') + dot(39, 70, 5) + dot(67, 70, 5), L('M28 71q8-9 15 0M57 71q8-9 15 0'), dot(50, 67, 14, '#fff') + dot(52, 68, 7), dot(36, 70, 5) + dot(64, 70, 5) + L('M27 58l15 5M73 58l-15 5'),
    `<path d="M22 62h56v10q-13 10-26 0-13 10-30 0Z" fill="${INK}"/>`, dot(36, 69, 10, '#fff') + dot(64, 69, 10, '#fff') + dot(36, 65, 4.5) + dot(64, 65, 4.5), dot(36, 70, 5) + L('M56 70h16')];
  const MOUTH = [L('M39 86q11 11 22 0'), `<path d="M38 84h24q-1 15-12 15T38 84Z" fill="${INK}"/>`, dot(50, 89, 5), L('M39 89q6-6 11 0t11 0'), L('M41 91q10-8 18 0'), `<path d="M42 83h16l-8 11Z" fill="#ff8a1f"/>`, L('M40 87h20') + `<path d="M50 88h9v7q-5 4-9 0Z" fill="#e2402f"/>`];
  const HAT = ['', '', `<path d="M50 0 32 28q18 8 36 0Z" fill="#e2402f"/>` + dot(50, 3, 6, '#ffb300'), `<path d="M30 28V17Q18 12 27 4q8-5 14 0 8-7 17 0 9-4 15 1 6 8-3 12v11q-20 8-40 0Z" fill="#fff"/>`, L('M50 18V6', 4, '#2f8a3c') + `<path d="M50 9Q36 8 34-1 48-3 50 9 54-4 68 0 64 10 50 9Z" fill="#46b87a"/>`,
    `<path d="M50 20 30 9v21ZM50 20 70 9v21Z" fill="#d63c8c"/>` + dot(50, 20, 6, '#a8286b'), L('M24 42q26 10 52 0', 8, '#4f86ec'), `<path d="M26 32Q28 7 50 7t24 25q-24 8-48 0Z" fill="#4f86ec"/><path d="M60 33q22-4 32 5-16 6-34 1Z" fill="#2f5fb8"/>`,
    `<path d="M32 24 30-5h40l-2 29q-18 6-36 0Z" fill="${INK}"/><path d="M31.500 14q18 6 37 0l-.5 9q-18 6-36 0Z" fill="#e2402f"/><path d="M18 25q32 13 64 0l-3 8q-29 9-58 0Z" fill="${INK}"/>`,
    `<path d="M54-6 28 28q22 9 44 0Z" fill="#5b3fb8"/><path d="M16 30q34-9 68 0-34 15-68 0Z" fill="#46309a"/>` + dot(48, 16, 3.5, '#ffd21f') + dot(58, 22, 2.6, '#ffd21f') + dot(53, 5, 2.4, '#ffd21f'),
    `<path d="M31 25Q32 0 42 0q8 6 16 0 10 0 11 25-19 8-38 0Z" fill="#a5642e"/><path d="M8 24q12-4 22 1 20 7 40 0 10-5 22-1-14 15-42 15T8 24Z" fill="#8a4f20"/>` + L('M32 22q18 7 36 0', 4, '#ffd21f'),
    [[22, 38, '#ff9db5'], [34, 27, '#fff'], [50, 22, '#ffd21f'], [66, 27, '#ff7a59'], [78, 38, '#c9a5ff']].map(([x, y, c]) => [0, 1, 2, 3, 4].map(i => dot(+(x + Math.cos(i * 1.257) * 6).toFixed(1), +(y + Math.sin(i * 1.257) * 6).toFixed(1), 4.6, c)).join('') + dot(x, y, 3.6, '#e2402f')).join(''),
    L('M12 66V56Q14 12 50 12t38 44v10', 7, '#2b2f45') + `<rect x="3" y="56" width="16" height="28" rx="8" fill="#e2402f"/><rect x="81" y="56" width="16" height="28" rx="8" fill="#e2402f"/>`,
    `<ellipse cx="50" cy="4" rx="25" ry="7" fill="none" stroke="#fff3b0" stroke-width="9"/><ellipse cx="50" cy="4" rx="25" ry="7" fill="none" stroke="#ffc400" stroke-width="5"/>`,
    `<path d="M80 26q18 8 12 36-10-6-18-24Z" fill="#b8246f"/><path d="M19 37Q10 0 50-2t31 39q-31-13-62 0Z" fill="#e8368f"/>` + L('M22 28Q46 0 76 14M30 9Q58 4 79 28', 5, '#ffc400') + dot(50, 20, 6, '#ffc400') + dot(50, 20, 3, '#1f9e6b'),
    `<path d="M26 32Q28 8 50 8V36Q38 36 26 32Z" fill="#e2402f"/><path d="M74 32Q72 8 50 8V36Q62 36 74 32Z" fill="#4f86ec"/>` + L('M50 8V0', 4) + `<ellipse cx="37" cy="-1" rx="13" ry="4" fill="#ffd21f"/><ellipse cx="63" cy="-1" rx="13" ry="4" fill="#ffd21f"/>`];
  const CROWN = `<path d="M28 27 24 2l15 11L50-3l11 16L76 2l-4 25q-22 7-44 0Z" fill="#ffb300"/>`, at = (a, i) => a[Math.abs(i | 0) % a.length];
  const HORNS = `<path d="M26 40C8 34 2 18 8 2c6 12 16 14 30 18ZM74 40C92 34 98 18 92 2c-6 12-16 14-30 18Z" fill="#fffaf2" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  // Yesterday's first one out: green fumes and flies.
  const fly = (x, y) => `<g class="fly"><ellipse cx="${x - 3}" cy="${y - 4}" rx="4" ry="2.500" fill="#fff" opacity=".85"/><ellipse cx="${x + 3}" cy="${y - 4}" rx="4" ry="2.500" fill="#fff" opacity=".85"/>${dot(x, y, 3.6)}</g>`;
  const STINK = `<g class="fumes">${L('M10 34q-9-9 0-18t0-18', 6, '#5f9e1f')}${L('M50 12q-9-7 0-14', 6, '#5f9e1f')}${L('M90 34q9-9 0-18t0-18', 6, '#5f9e1f')}</g><path d="${SHAPE}" fill="#6fae24" opacity=".28"/>${fly(8, 58)}${fly(94, 48)}${fly(72, 6)}`;
  const CRACK = [L('M12 56 25 64 34 52 45 62 54 49 63 58'), L('M88 78 77 72 70 84 60 76 52 88 44 80M54 49 63 58 72 47')];
  const face = av => at(EYES, av[2]) + at(MOUTH, av[3]);
  EGG.face = (av = [0, 0, 0, 0, 0], { cracks = 0, crown = false, stink = false, boss = false } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -6 100 132" width="200" height="264" aria-hidden="true"><path d="${SHAPE}" fill="${at(C, av[0])}"/>${SKIN[av[0]] || ''}${at(PATTERN, av[1])}<path d="M74 40C84 54 91 70 91 84c0 25-17 40-41 40-14 0-25-5-32-14 30 6 62-12 56-70Z" fill="${INK}" opacity=".12"/>${face(av)}${CRACK.slice(0, cracks).join('')}${boss ? HORNS : crown ? CROWN : at(HAT, av[4])}${stink ? STINK : ''}</svg>`;
  // Fried: the same face on a yolk of the player's own colour.
  EGG.fried = (av, stink) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110" width="280" height="220" aria-hidden="true"><path d="M20 38C30 8 58 20 76 10s44 2 48 26-2 22 6 38-22 32-44 24-26 14-48 4S2 88 10 70 12 56 20 38Z" fill="#fffaf2"/><circle cx="70" cy="55" r="33" fill="${at(C, av[0]) === '#fffaf2' ? '#ffd21f' : at(C, av[0])}"/><path d="M50 40q7-9 17-10" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/><g transform="translate(27 -7) scale(.86)">${face(av)}</g></svg>`;
  // The egg that has a new look inside, with 0 to 2 cracks.
  EGG.mystery = n => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -6 100 132" aria-hidden="true"><path d="${SHAPE}" fill="#ffb300"/>${[[28, 50, 8], [66, 40, 6], [76, 78, 9], [30, 94, 7], [56, 106, 6], [46, 62, 5]].map(([x, y, r]) => dot(x, y, r, '#fffaf2')).join('')}<text x="50" y="90" font-size="46" text-anchor="middle" font-family="Chango, sans-serif" fill="${INK}">?</text>${CRACK.slice(0, n).join('')}</svg>`;
  // Every look, by part: [number, name, how rare]. 0 is what everybody starts with, 3 is legendary. closet.js hands them out.
  EGG.PARTS = [
    { name: 'Shell', items: [[0, 'White', 0], [3, 'Pink', 0], [5, 'Blue', 0], [6, 'Green', 0], [1, 'Yellow', 1], [2, 'Coral', 1], [4, 'Purple', 1], [7, 'Brown', 1], [8, 'Cream', 1], [9, 'Magenta', 1], [10, 'Lime', 1], [11, 'Stone', 1], [14, 'Laddu', 2], [13, 'Watermelon', 3], [12, 'Solid gold', 3]] },
    { name: 'Pattern', items: [[0, 'Plain', 0], [1, 'Spots', 0], [2, 'Waves', 1], [3, 'Zigzag', 1], [4, 'Freckles', 1], [5, 'Stripes', 1], [6, 'Stars', 2], [7, 'Hearts', 2], [8, 'Lightning', 3]] },
    { name: 'Eyes', items: [[0, 'Dots', 0], [1, 'Wide awake', 0], [2, 'Happy', 0], [4, 'Angry', 0], [6, 'Eye roll', 1], [7, 'Wink', 1], [3, 'One big eye', 2], [5, 'Shades', 2]] },
    { name: 'Mouth', items: [[0, 'Smile', 0], [1, 'Big laugh', 0], [2, 'Gasp', 0], [4, 'Sad', 0], [3, 'Wobbly', 1], [5, 'Beak', 1], [6, 'Tongue out', 2]] },
    { name: 'Hat', items: [[0, 'No hat', 0], [2, 'Party hat', 1], [4, 'Sprout', 1], [5, 'Bow', 1], [6, 'Headband', 1], [7, 'Cap', 1], [3, 'Chef hat', 2], [10, 'Cowboy hat', 2], [11, 'Flower crown', 2], [12, 'Headphones', 2], [15, 'Propeller cap', 2], [8, 'Top hat', 3], [9, 'Wizard hat', 3], [13, 'Halo', 3], [14, 'Royal safa', 3]] },
  ];
}
if (typeof module !== 'undefined') module.exports = EGG;
