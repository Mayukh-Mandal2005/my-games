// The players are sweets with faces. A face is four numbers: shape, colour, eyes, mouth.
var HB = globalThis.HB || (globalThis.HB = {});
{
  const K = '#2b0b1e', S = `stroke="${K}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"`, L = `fill="none" ${S}`, dot = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/>`;
  const C = ['#ffe14a', '#8fe8cb', '#ff5d5d', '#ffffff', '#b79bff', '#ffab52', '#7fd0ff', '#d6f26a'];
  const BODY = [
    c => `<path d="M22 50 4 34v32ZM78 50l18-16v32Z" fill="${c}" ${S}/><circle cx="50" cy="50" r="33" fill="${c}" ${S}/>`,                                   // wrapped sweet
    c => `<path d="M14 82C14 40 26 14 50 14s36 26 36 68q-9 8-18 0-9 8-18 0-9 8-18 0-9 8-18 0Z" fill="${c}" ${S}/>`,                                      // gumdrop
    c => `<path d="M50 88C10 62 8 40 15 27c8-14 27-12 35 3 8-15 27-17 35-3 7 13 5 35-35 61Z" fill="${c}" ${S}/>`,                                       // heart
    c => `<path d="M50 82v16" ${L}/><circle cx="50" cy="48" r="36" fill="${c}" ${S}/><path d="M50 18a30 30 0 0 1 30 30" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`, // lollipop
    c => `<rect x="14" y="18" width="72" height="68" rx="15" fill="${c}" ${S}/><path d="M17 30h66" fill="none" stroke="#fff" stroke-width="7"/>`,       // fudge
    c => `<circle cx="27" cy="22" r="12" fill="${c}" ${S}/><circle cx="73" cy="22" r="12" fill="${c}" ${S}/><path d="M50 15c26 0 37 16 37 37S72 88 50 88 13 73 13 52s11-37 37-37Z" fill="${c}" ${S}/>`, // jelly bear
  ];
  const EYES = [
    dot(38, 46) + dot(62, 46), [37, 63].map(x => `<circle cx="${x}" cy="45" r="10" fill="#fff" ${S}/>`).join('') + dot(39, 46) + dot(65, 46),
    `<path d="M30 48q7-9 15 0M55 48q7-9 15 0" ${L}/>`, dot(38, 47) + `<path d="M55 47h14" ${L}/>`,
    dot(38, 49) + dot(62, 49) + `<path d="M29 40l15-4M71 34l-14-1" ${L}/>`,
  ];
  const MOUTH = [`<path d="M38 63q12 12 24 0" ${L}/>`, `<path d="M37 61h26q-2 16-13 16T37 61Z" fill="${K}"/>`, `<path d="M40 66q11 4 21-5" ${L}/>`, `<circle cx="50" cy="67" r="6" fill="${K}"/>`, `<path d="M38 66q6-7 12 0t12 0" ${L}/>`];
  const at = (a, i) => a[Math.abs(i | 0) % a.length];
  HB.face = (av = [0, 0, 0, 0]) => `<svg viewBox="0 0 100 100" aria-hidden="true">${at(BODY, av[0])(at(C, av[1]))}${at(EYES, av[2])}${at(MOUTH, av[3])}</svg>`;
  HB.newFace = () => [BODY, C, EYES, MOUTH].map(a => Math.floor(Math.random() * a.length));
  HB.laugh = '<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="16"/><path d="M11 15l5 2.5-5 2.5M29 15l-5 2.5 5 2.5"/><path d="M12 24h16q-2 8-8 8t-8-8Z" fill="currentColor"/></svg>';
}
