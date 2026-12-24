// A "QR code" button beside "Copy the link" in every room game, so a friend sitting next to you
// can join by pointing their camera at your screen. The code is drawn here, on your device.
// qrcode.js next to this file is Kazuhiko Arase's QR Code Generator (MIT licence, see its top).
{
  const copy = document.getElementById('copy'), code = document.getElementById('codeBig');
  if (copy && code) {
    const css = document.createElement('style');
    css.textContent = `
      dialog.qr { box-sizing: border-box; width: min(360px, calc(100vw - 24px), calc(100dvh - 150px)); min-width: 240px; max-height: calc(100dvh - 16px); margin: auto; padding: 16px; overflow: auto; border: 0; border-radius: 20px; background: #fff; color: #171a2b; font: 16px/1.4 system-ui, sans-serif; text-align: center; text-shadow: none; letter-spacing: 0; text-transform: none; box-shadow: 0 24px 60px rgba(0,0,0,.35); }
      dialog.qr::backdrop { background: rgba(10,12,30,.7); }
      dialog.qr svg { display: block; width: 100%; height: auto; }
      dialog.qr p { all: unset; display: block; margin: 8px 0 10px; }
      dialog.qr button { all: unset; box-sizing: border-box; display: block; width: 100%; min-height: 46px; border-radius: 12px; background: #e9ebf5; color: #171a2b; font: 700 16px/46px system-ui, sans-serif; text-align: center; cursor: pointer; }
      dialog.qr button:focus-visible { outline: 3px solid #7a8bff; }`;
    document.head.append(css);

    const show = document.createElement('button'), share = document.getElementById('share');
    show.type = 'button'; show.id = 'qrShow'; show.textContent = 'QR code';
    show.className = (share ?? copy).className;
    copy.after(show);

    let box;
    show.onclick = () => {
      const room = code.textContent.trim(); if (!room) return;
      if (!box) {
        box = document.createElement('dialog'); box.className = 'qr'; box.setAttribute('aria-label', 'QR code to join this room');
        box.innerHTML = '<span></span><p></p><button type="button">Close</button>';
        box.querySelector('button').onclick = () => box.close();
        box.onclick = e => { if (e.target === box) box.close(); };
        for (const type of ['keydown', 'keyup', 'pointerdown', 'click']) box.addEventListener(type, e => e.stopPropagation());
        document.body.append(box);
      }
      const qr = qrcode(0, 'M');   // 0: as small a code as fits the link
      qr.addData(location.href.split('#')[0] + '#' + room); qr.make();
      box.querySelector('span').innerHTML = qr.createSvgTag({ scalable: true, margin: 4 * 4, cellSize: 4 });
      box.querySelector('p').textContent = `Point a phone camera here to join room ${room}`;
      box.showModal();
    };
  }
}
