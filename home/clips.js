// A few seconds of real play inside a card, without sound: thumbs/<game>.mp4, for cards with data-clip.
//   With a mouse or the keyboard: the card you point at plays, over and over.
//   With a finger there is nothing to point with, so once the page stands still the cards on the
//   screen take turns, one at a time.
// A clip is only fetched when it is about to play, and never when the visitor saves data.

export function createClips(links, { still = false } = {}) {
  const cards = links.filter((link) => 'clip' in link.dataset).map((link) => ({ link, picture: link.querySelector('.picture'), video: null }));
  const byHand = matchMedia('(hover: none)');
  let playing = null;
  let turn = 0;       // counts up, so an answer that comes too late can tell it is too late
  let soon = 0;

  const thrifty = () => navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '') || navigator.onLine === false;

  function stop() {
    clearTimeout(soon);
    turn++;
    if (!playing) return;
    const { picture, video } = playing;
    playing = null;
    picture.classList.remove('moving');
    video?.pause();
  }

  async function play(card) {
    if (playing === card) return;
    stop();
    if (still || document.hidden || thrifty()) return;
    playing = card;
    const mine = turn;
    try {
      if (!card.video) {
        // iPhones only play a video from a server that can send it in parts. A copy in memory always works.
        const answer = await fetch(`thumbs/${card.link.dataset.game}.mp4`);
        if (!answer.ok) throw new Error('no clip');
        const film = await answer.blob();
        if (!card.video) {
          card.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, src: URL.createObjectURL(film) });
          card.video.setAttribute('aria-hidden', 'true');
          card.video.addEventListener('ended', () => { if (playing === card) next(card); });
          card.picture.append(card.video);
        }
      }
      if (mine !== turn) return;
      card.video.currentTime = 0;
      await card.video.play();
      if (mine === turn) card.picture.classList.add('moving');
    } catch {
      if (mine === turn) playing = null;   // the picture stays, as it was
    }
  }

  // The cards you can see whole, from the middle of the screen outwards.
  function inView() {
    return cards.filter((c) => !c.link.parentElement.hidden).map((card) => ({ card, box: card.picture.getBoundingClientRect() }))
      .filter(({ box }) => box.top >= 0 && box.bottom <= innerHeight)
      .sort((a, b) => Math.abs(a.box.top + a.box.bottom - innerHeight) - Math.abs(b.box.top + b.box.bottom - innerHeight) || a.box.left - b.box.left)
      .map(({ card }) => card);
  }
  function next(card) {
    if (!byHand.matches) { card.video.currentTime = 0; card.video.play().catch(() => {}); return; }
    const seen = inView();
    stop();
    if (seen.length) play(seen[(seen.indexOf(card) + 1) % seen.length]);
  }
  function settle() {
    if (!byHand.matches) return;
    clearTimeout(soon);
    if (playing && !inView().includes(playing)) stop();
    soon = setTimeout(() => { if (!playing) { const [first] = inView(); if (first) play(first); } }, 500);
  }

  for (const card of cards) {
    card.link.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') play(card); });
    card.link.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && playing === card) stop(); });
    card.link.addEventListener('focus', () => { if (card.link.matches(':focus-visible')) play(card); });
    card.link.addEventListener('blur', () => { if (playing === card) stop(); });
  }
  window.addEventListener('scroll', settle, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else settle(); });

  return { setStill(on) { still = on; stop(); if (!still) settle(); } };
}
