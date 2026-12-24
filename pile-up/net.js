// Connects to the shared pile. If there is no server, the same rules run in this browser and
// the pile is only yours.
var PU = globalThis.PU || (globalThis.PU = {});
{
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: nothing is kept */ } };
  let token = get('pu-token');
  if (!token) { token = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); put('pu-token', token); }

  const address = () => PU.config.server || (location.protocol.startsWith('http') ? location.origin.replace(/^http/, 'ws') + new URL('live', location.href).pathname : '');

  // on(message) gets everything the host sends. status('shared' | 'alone' | 'lost')
  PU.connect = (me, on, status) => {
    let ws, tries = 0, met = false, closed = false, local = null;

    const alone = () => {
      const day = PU.level.dayOf(Date.now());
      try { for (const k of Object.keys(localStorage)) if (k.startsWith('pu-pile/') && +k.split('/')[1] < day - 1) localStorage.removeItem(k); } catch { /* storage blocked */ }
      const mem = {}, store = { get: k => mem[k] ?? get('pu-pile/' + k), put: (k, v) => { mem[k] = v; put('pu-pile/' + k, v); } };
      const c = { key: 0, who: null, send: m => queueMicrotask(() => on(structuredClone(m))) };
      const host = new PU.Host(store, () => [c]);
      local = { host, c }; status('alone'); host.join(c, 'me', me);
    };

    const open = () => {
      const url = address(); if (!url) return alone();
      let hello = false;
      try { ws = new WebSocket(url); } catch { return alone(); }
      const give = setTimeout(() => ws.close(), 6000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hi', token, ...me }));
      ws.onmessage = e => { const m = JSON.parse(e.data); if (!hello) { if (met) globalThis.VERSION?.check(); hello = met = true; tries = 0; clearTimeout(give); status('shared'); } on(m); };
      ws.onclose = () => {
        clearTimeout(give); if (closed) return;
        if (!met) return alone();          // never got through: play alone
        status('lost'); setTimeout(open, Math.min(15000, 800 * 2 ** tries++) * (.7 + Math.random() * .6));
      };
    };
    open();
    return {
      send(m) { if (local) local.host.message(local.c, structuredClone(m)); else if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
      me(name, look) { me.name = name; me.look = look; this.send({ t: 'me', name, look }); },
      again() { if (local) local.host.roll(); else ws?.close(); },
      stop() { closed = true; ws?.close(); },
    };
  };
}
