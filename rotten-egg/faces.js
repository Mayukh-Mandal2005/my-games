// The players, drawn as SVG. An egg is five numbers: shell, pattern, eyes, mouth, hat.
var EGG = globalThis.EGG || (globalThis.EGG = {});
{
  const INK = '#3b1230', C = ['#fffaf2', '#ffb300', '#ff7a59', '#ff9db5', '#8b6be0', '#4f86ec', '#46b87a', '#c98a5a', '#f2d9b8', '#d63c8c', '#b9e04a', '#8a93a8'];
  const L = (d, w = 4.5, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, dot = (x, y, r, c = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const SHAPE = 'M50 16C73 16 91 55 91 82c0 26-17 42-41 42S9 108 9 82C9 55 27 16 50 16Z';
  const P = 'rgba(59,18,48,.16)', W = 'rgba(255,255,255,.55)';
  const PATTERN = ['', dot(27, 98, 7, P) + dot(44, 110, 5, P) + dot(72, 101, 8, P) + dot(76, 60, 5, P) + dot(33, 45, 5, P), L('M17 97q8-9 16 0t16 0 16 0 18-1', 6, W) + L('M27 111q8-8 15 0t15 0 15-1', 6, W), L('M16 98 28 88l11 11 11-11 11 11 11-11 12 10', 6, P),
    dot(26, 62, 3, P) + dot(34, 38, 3, P) + dot(65, 36, 3, P) + dot(78, 68, 3, P) + dot(24, 92, 3, P) + dot(45, 113, 3, P) + dot(66, 108, 3, P) + dot(80, 92, 3, P), L('M30 34q20 9 40 0M24 45q26 11 52 0', 5, W)];
  const EYES = [dot(36, 70, 5) + dot(64, 70, 5), dot(36, 69, 11, '#fff') + dot(64, 69, 11, '#fff') + dot(39, 70, 5) + dot(67, 70, 5), L('M28 71q8-9 15 0M57 71q8-9 15 0'), dot(50, 67, 14, '#fff') + dot(52, 68, 7), dot(36, 70, 5) + dot(64, 70, 5) + L('M27 58l15 5M73 58l-15 5'),
    `<path d="M22 62h56v10q-13 10-26 0-13 10-30 0Z" fill="${INK}"/>`, dot(36, 69, 10, '#fff') + dot(64, 69, 10, '#fff') + dot(36, 65, 4.5) + dot(64, 65, 4.5), dot(36, 70, 5) + L('M56 70h16')];
  const MOUTH = [L('M39 86q11 11 22 0'), `<path d="M38 84h24q-1 15-12 15T38 84Z" fill="${INK}"/>`, dot(50, 89, 5), L('M39 89q6-6 11 0t11 0'), L('M41 91q10-8 18 0'), `<path d="M42 83h16l-8 11Z" fill="#ff8a1f"/>`, L('M40 87h20') + `<path d="M50 88h9v7q-5 4-9 0Z" fill="#e2402f"/>`];
  const HAT = ['', '', `<path d="M50 0 32 28q18 8 36 0Z" fill="#e2402f"/>` + dot(50, 3, 6, '#ffb300'), `<path d="M30 28V17Q18 12 27 4q8-5 14 0 8-7 17 0 9-4 15 1 6 8-3 12v11q-20 8-40 0Z" fill="#fff"/>`, L('M50 18V6', 4, '#2f8a3c') + `<path d="M50 9Q36 8 34-1 48-3 50 9 54-4 68 0 64 10 50 9Z" fill="#46b87a"/>`,
    `<path d="M50 20 30 9v21ZM50 20 70 9v21Z" fill="#d63c8c"/>` + dot(50, 20, 6, '#a8286b'), L('M24 42q26 10 52 0', 8, '#4f86ec'), `<path d="M26 32Q28 7 50 7t24 25q-24 8-48 0Z" fill="#4f86ec"/><path d="M60 33q22-4 32 5-16 6-34 1Z" fill="#2f5fb8"/>`];
  const CROWN = `<path d="M28 27 24 2l15 11L50-3l11 16L76 2l-4 25q-22 7-44 0Z" fill="#ffb300"/>`, at = (a, i) => a[Math.abs(i | 0) % a.length];
  const CRACK = [L('M12 56 25 64 34 52 45 62 54 49 63 58'), L('M88 78 77 72 70 84 60 76 52 88 44 80M54 49 63 58 72 47')];
  const face = av => at(EYES, av[2]) + at(MOUTH, av[3]);
  EGG.face = (av = [0, 0, 0, 0, 0], { cracks = 0, crown = false } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -6 100 132" width="200" height="264" aria-hidden="true"><path d="${SHAPE}" fill="${at(C, av[0])}"/>${at(PATTERN, av[1])}<path d="M74 40C84 54 91 70 91 84c0 25-17 40-41 40-14 0-25-5-32-14 30 6 62-12 56-70Z" fill="${INK}" opacity=".12"/>${face(av)}${CRACK.slice(0, cracks).join('')}${crown ? CROWN : at(HAT, av[4])}</svg>`;
  // Fried: the same face on a yolk of the player's own colour.
  EGG.fried = av => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110" width="280" height="220" aria-hidden="true"><path d="M20 38C30 8 58 20 76 10s44 2 48 26-2 22 6 38-22 32-44 24-26 14-48 4S2 88 10 70 12 56 20 38Z" fill="#fffaf2"/><circle cx="70" cy="55" r="33" fill="${at(C, av[0]) === '#fffaf2' ? '#ffd21f' : at(C, av[0])}"/><path d="M50 40q7-9 17-10" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/><g transform="translate(27 -7) scale(.86)">${face(av)}</g></svg>`;
  EGG.newFace = () => [C, PATTERN, EYES, MOUTH, HAT].map(a => Math.floor(Math.random() * a.length));
}
