// The way back to the main page. Any button with the class "go-home" gets a small house on it.
// On a game's start screen it goes straight there. Anywhere else it asks first, so a stray tap
// in the middle of a game never throws anyone out. Put this script after the game's own ones.
{
  const css = document.createElement('style');
  css.textContent = `
    .go-home { display: inline-grid; place-items: center; flex: none; min-width: 44px; }
    .go-home svg { display: block; width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
    dialog.leaving { box-sizing: border-box; width: min(360px, calc(100vw - 24px)); max-height: calc(100dvh - 16px); margin: auto; padding: 22px; overflow: auto; border: 0; border-radius: 20px; background: #fff; color: inherit; text-align: center; touch-action: manipulation; }
    dialog.leaving::backdrop { background: rgba(10,12,30,.6); }
    dialog.leaving h2 { margin: 0 0 8px; font-size: 27px; line-height: 1.15; }
    dialog.leaving p { margin: 0 0 8px; }
    dialog.leaving div { display: grid; gap: 12px; margin-top: 16px; }
    dialog.leaving div button { width: 100%; margin: 0; justify-content: center; text-align: center; }
    @media (max-height: 430px) { dialog.leaving { width: min(520px, calc(100vw - 24px)); padding: 16px; } dialog.leaving div { grid-template-columns: 1fr 1fr; } dialog.leaving div :first-child { grid-column: 1 / -1; } }`;
  document.head.append(css);

  const main = () => location.assign('../');
  const starting = button => button.closest('#title') || document.querySelector('[data-screen]')?.dataset.screen === 'home';
  let box;
  // toStart is what the button did before this script: back to the game's own start screen.
  const ask = (button, toStart) => {
    box?.remove(); box = document.createElement('dialog'); box.className = 'leaving'; box.setAttribute('aria-labelledby', 'leaving');
    // These classes are the games' own button styles; each game uses the ones it knows.
    box.innerHTML = `<h2 id="leaving">Leave the game?</h2><p></p><div><button type="button" class="big hot red go">Stay</button><button type="button" class="big pale plain">Main page</button><button type="button" class="big pale plain">Start screen</button></div>`;
    const note = box.querySelector('p'), [stay, out, start] = box.querySelectorAll('button'), room = location.hash.length === 6;
    note.textContent = button.dataset.note || (room ? 'Your friends stay in the room.' : ''); note.hidden = !note.textContent;
    stay.onclick = () => box.close();
    // Leave the room properly before going, so the friends get a new host at once. Just closing the page
    // looks like a refresh to the server, and it would keep them waiting ten seconds for us.
    out.onclick = () => { if (!room) return main(); for (const b of [stay, out, start]) b.disabled = true; toStart?.(); setTimeout(main, 400); }; start.onclick = () => { box.close(); toStart?.(); };
    // Nothing pressed here may steer the game behind. Letting go of a key still has to reach it.
    for (const type of ['keydown', 'keypress', 'pointerdown', 'click']) box.addEventListener(type, e => e.stopPropagation());
    document.body.append(box); box.showModal();
  };
  for (const button of document.querySelectorAll('.go-home')) {
    const toStart = button.onclick;
    button.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.500 12 4l9 7.500M5.500 9.500V20h13V9.500M10 20v-6h4v6"/></svg>');
    button.setAttribute('aria-label', 'Main page'); button.title = 'Main page';
    button.onclick = () => { if (starting(button)) main(); else ask(button, toStart); };
  }
}
