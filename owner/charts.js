// The drawing part of the dashboard: a few small charts, made of plain page elements. Names come
// from strangers, so everything goes in as text, never as HTML.
const CHARTS = (() => {
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
  const svg = (tag, attrs = {}, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; return e; };

  // One small label follows the mouse, a tap, or the keyboard.
  const tip = document.getElementById('tip');
  const hide = () => { tip.hidden = true; };
  const showAt = (text, x, y) => {
    tip.textContent = text; tip.hidden = false; const { width, height } = tip.getBoundingClientRect();
    tip.style.transform = `translate(${Math.max(8, Math.min(innerWidth - width - 8, x - width / 2))}px, ${y - height - 12 < 8 ? y + 18 : y - height - 12}px)`;
  };
  const explain = (node, text) => {
    const show = () => { const b = node.getBoundingClientRect(); showAt(text, b.left + b.width / 2, b.top); };
    node.onpointerenter = show; node.onpointerleave = hide; node.onfocus = show; node.onblur = hide; return node;
  };
  addEventListener('scroll', hide, { passive: true });

  // A round number for the top of a chart, with two or four equal steps below it.
  const roundUp = most => { if (most <= 4) return 4; const p = 10 ** Math.floor(Math.log10(most)); return [1, 2, 4, 5, 8, 10].map(k => k * p).find(v => v >= most && v % 2 === 0) ?? 10 * p; };

  // Columns over time. items: [{ n, text, tip, dim }]. The chart is as wide as its card.
  function columns(box, items, show) {
    const W = Math.max(240, box.clientWidth), H = box.clientWidth > 480 ? 340 : 230, left = 52, bottom = 26, top = 22, h = H - top - bottom, max = roundUp(Math.max(...items.map(i => i.n))), step = (W - left) / items.length;
    const wide = Math.max(1, Math.min(24, step - 2)), y = n => top + h - n / max * h, most = items.reduce((a, b, i) => b.n > items[a].n ? i : a, 0);
    const root = svg('svg', { class: 'plot', viewBox: `0 0 ${W} ${H}`, height: H, tabindex: 0, role: 'img', 'aria-label': items.map(i => i.tip.replace('\n', ': ')).join('. ') });
    for (const n of [max / 2, max]) root.append(svg('line', { class: 'grid', x1: left, x2: W, y1: y(n), y2: y(n) }), svg('text', { x: left - 8, y: y(n) + 4, 'text-anchor': 'end' }, show(n)));
    root.append(svg('text', { x: left - 8, y: y(0) + 4, 'text-anchor': 'end' }, '0'));
    const bars = items.map((item, i) => {
      const x = left + step * (i + .5) - wide / 2, t = Math.max(item.n ? 2 : 0, y(0) - y(item.n)), r = Math.min(4, wide / 2, t);
      const bar = svg('path', { class: 'bar' + (item.dim ? ' dim' : ''), d: t ? `M${x} ${y(0)}v${-(t - r)}q0 ${-r} ${r} ${-r}h${wide - 2 * r}q${r} 0 ${r} ${r}v${t - r}z` : '' }); root.append(bar); return bar;
    });
    // As many dates as fit, always with the newest.
    const every = Math.ceil(items.length / Math.max(2, Math.floor((W - left) / 74)));
    items.forEach((item, i) => { if ((items.length - 1 - i) % every === 0) { const end = items.length > 1 && i === items.length - 1; root.append(svg('text', { x: end ? W : Math.max(left + 14, left + step * (i + .5)), y: H - 6, 'text-anchor': end ? 'end' : 'middle' }, item.text)); } });
    if (items[most].n) root.append(svg('text', { class: 'value', x: Math.max(left + 12, Math.min(W - 14, left + step * (most + .5))), y: y(items[most].n) - 6, 'text-anchor': 'middle' }, show(items[most].n)));
    root.append(svg('line', { class: 'base', x1: left, x2: W, y1: y(0), y2: y(0) }));
    let at = -1;
    const point = i => { bars[at]?.classList.remove('on'); at = i; if (i < 0) { root.classList.remove('hot'); return hide(); } root.classList.add('hot'); bars[i].classList.add('on'); const b = root.getBoundingClientRect(); showAt(items[i].tip, b.left + left + step * (i + .5), b.top + y(items[i].n)); };
    root.onpointermove = root.onpointerdown = e => point(Math.max(0, Math.min(items.length - 1, Math.floor((e.clientX - root.getBoundingClientRect().left - left) / step))));
    root.onpointerleave = root.onblur = () => point(-1);
    root.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); point(at < 0 ? items.length - 1 : Math.max(0, Math.min(items.length - 1, at + d))); } };
    box.replaceChildren(root);
  }

  // Bars from the most to the least. items: [{ label, n, dim, tip, pick }]
  function bars(box, items, show) {
    const most = Math.max(1, ...items.map(i => i.n));
    box.replaceChildren(...items.map(i => explain(el('button', { type: 'button', className: 'rank' + (i.dim ? ' dim' : ''), onclick: i.pick }, el('span', {}, i.label), el('span', {}, Object.assign(el('i'), { style: `width: calc((100% - 4.5em) * ${i.n / most})` }), show(i.n))), i.tip)));
  }

  // Two parts of one whole.
  function split(box, a, b, unit) {
    const all = a.n + b.n; if (!all) return box.replaceChildren(el('p', { className: 'small' }, 'Nothing to show for this period yet.'));
    const part = (p, cls) => { const share = p.n / all, e = el('span', { className: cls }, share >= .14 ? `${Math.round(share * 100)}%` : ''); e.style.flex = `${p.n} 0 0`; return explain(e, `${p.label}\n${p.n} ${unit}, ${Math.round(share * 100)}%`); };
    const key = (p, colour) => el('span', {}, Object.assign(el('i'), { style: `background: var(--${colour})` }), `${p.label}: ${p.n.toLocaleString('en-IN')}`);
    box.replaceChildren(el('div', { className: 'split' }, ...[[a, 'a'], [b, 'b']].filter(([p]) => p.n).map(([p, c]) => part(p, c))), el('div', { className: 'legend' }, key(a, 'blue'), key(b, 'orange')));
  }

  // How strong a square is, from 0 (nothing) to 5 (the most).
  const level = (n, most) => n ? Math.max(1, Math.ceil(n / Math.max(5, most) * 5)) : 0;
  const cell = (tag, n, most, words, tipText) => { const lv = level(n, most), e = el(tag, { className: 'cell' + (lv ? ` l${lv}` : '') }, words); return tipText ? explain(e, tipText) : e; };

  return { el, columns, bars, split, cell, hide };
})();
