// The feedback button. Any element with the class "fb-open" opens a small box, and what is typed
// there goes to the owner of the site. Inside games the button also has "fb-link", which makes it
// look like a plain underlined link in whatever colours the game uses.
{
  const first = location.pathname.split('/')[1] ?? '', game = !first || first.includes('.') ? 'home' : first;
  const css = document.createElement('style');
  css.textContent = `
    button.fb-link.fb-link { all: unset; display: block; box-sizing: border-box; width: max-content; max-width: 100%; margin: 6px auto 0; padding: 0 8px; min-height: 44px; line-height: 44px; font-size: 15px; text-align: center; text-decoration: underline; text-underline-offset: 4px; opacity: .8; cursor: pointer; pointer-events: auto; }
    button.fb-link.fb-link:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
    dialog.fb { box-sizing: border-box; width: min(420px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); margin: auto; padding: 20px; overflow: auto; border: 0; border-radius: 20px; background: #fff; color: #171a2b; font: 16px/1.45 system-ui, sans-serif; text-align: left; text-shadow: none; letter-spacing: 0; text-transform: none; box-shadow: 0 24px 60px rgba(0,0,0,.35); -webkit-user-select: text; user-select: text; touch-action: manipulation; }
    dialog.fb::backdrop { background: rgba(10,12,30,.6); }
    dialog.fb h2 { all: unset; display: block; font: 700 22px/1.25 system-ui, sans-serif; margin-bottom: 6px; }
    dialog.fb p { all: unset; display: block; margin: 0 0 12px; }
    dialog.fb textarea { display: block; box-sizing: border-box; width: 100%; height: 120px; margin: 0; padding: 10px 12px; resize: vertical; border: 2px solid #c6cbe0; border-radius: 12px; background: #fff; color: #171a2b; font: 16px/1.4 system-ui, sans-serif; -webkit-user-select: text; user-select: text; }
    dialog.fb label { all: unset; display: block; flex: 1; min-width: 0; font: 600 14px/1.4 system-ui, sans-serif; }
    dialog.fb input { all: unset; display: block; box-sizing: border-box; width: 100%; height: 44px; margin-top: 4px; padding: 0 12px; border: 2px solid #c6cbe0; border-radius: 12px; background: #fff; color: #171a2b; font: 16px/40px system-ui, sans-serif; cursor: text; -webkit-user-select: text; user-select: text; }
    dialog.fb div { display: flex; gap: 10px; margin-top: 12px; }
    dialog.fb div button { all: unset; box-sizing: border-box; flex: 1; min-height: 46px; border-radius: 12px; background: #e9ebf5; color: #171a2b; font: 700 16px/46px system-ui, sans-serif; text-align: center; cursor: pointer; }
    dialog.fb div button[type="submit"] { background: #2d3fd3; color: #fff; }
    dialog.fb div button:disabled { opacity: .5; cursor: default; }
    dialog.fb div button:focus-visible, dialog.fb textarea:focus-visible, dialog.fb input:focus-visible { outline: 3px solid #7a8bff; outline-offset: 1px; }
    dialog.fb output { display: block; margin-top: 10px; min-height: 1.45em; }
    @media (max-height: 430px) { dialog.fb { padding: 12px 16px; } dialog.fb textarea { height: 64px; } dialog.fb h2 { font-size: 18px; } dialog.fb p { font-size: 14px; margin-bottom: 8px; } dialog.fb div { margin-top: 4px; } dialog.fb output { margin-top: 4px; } }`;
  document.head.append(css);

  let box;
  const make = () => {
    box = document.createElement('dialog'); box.className = 'fb'; box.setAttribute('aria-labelledby', 'fb-title');
    box.innerHTML = `<form>
      <h2 id="fb-title">Tell us what you think</h2>
      <p>What is broken, boring or great?</p>
      <textarea maxlength="1000" required aria-label="Your feedback"></textarea>
      <div><label>Name (optional)<input name="name" maxlength="60" autocomplete="name"></label><label>Email (optional)<input name="email" type="email" maxlength="120" autocomplete="email"></label></div>
      <output role="status"></output>
      <div><button type="button">Close</button><button type="submit">Send</button></div>
    </form>`;
    document.body.append(box);
    const form = box.firstElementChild, text = form.querySelector('textarea'), said = form.querySelector('output'), [close, send] = form.querySelectorAll('button'), [name, email] = form.querySelectorAll('input');
    close.onclick = () => box.close();
    // Typing here must not steer anything in the game behind.
    for (const type of ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'click']) box.addEventListener(type, e => e.stopPropagation());
    form.onsubmit = async e => {
      e.preventDefault();
      const words = text.value.trim();
      if (!words) { said.textContent = 'Write something first.'; return; }
      send.disabled = true; said.textContent = 'Sending…';
      try {
        const answer = await fetch('/api/feedback', { method: 'POST', body: JSON.stringify({ g: game, d: matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer', t: words, n: name.value.trim(), e: email.value.trim() }) });
        if (answer.ok) { text.value = ''; said.textContent = 'Sent. Thank you!'; }
        else said.textContent = answer.status === 429 ? 'That is a lot of messages. Please try again later.' : answer.status === 422 ? 'That email address does not look right.' : 'It did not send. Please try again.';
      } catch { said.textContent = 'It did not send. Check your internet and try again.'; }
      send.disabled = false;
    };
  };

  addEventListener('click', e => {
    if (!e.target.closest?.('.fb-open')) return;
    e.preventDefault();
    if (!box) make();
    box.querySelector('output').textContent = '';
    box.showModal();
    box.querySelector('textarea').focus();
  });
}
