// "Today's challenge" on the home page. The rules and the streak are in shared/daily.js;
// this file only shows them.
const $ = (id) => document.getElementById(id);
const DAILY = globalThis.DAILY;

function show() {
  const { result, done, streak, best, week, kept } = DAILY.state();
  const safe = done.me || done.pile; // nothing more is needed today

  $('new-in').textContent = `New ones in ${DAILY.timeLeft()}.`;
  $('streak').textContent = !streak ? 'No streak yet'
    : `${DAILY.many(streak, 'day')} ${streak > 1 ? 'in a row' : 'so far'}${safe ? '' : ', keep it going'}${best > streak ? ` (your best is ${best})` : ''}`;
  $('copy-result').hidden = !safe;
  $('not-kept').hidden = kept;

  // One drop for each of the last seven days, in the colours of the games that were done.
  $('week').setAttribute('aria-label', `Done on ${week.filter((d) => d.me || d.pile).length} of the last ${week.length} days`);
  $('week').replaceChildren(...week.map((d) => {
    const drop = document.createElement('i');
    drop.classList.toggle('me', d.me);
    drop.classList.toggle('pile', d.pile);
    return drop;
  }));

  const status = {
    me: done.me ? `Done: ${DAILY.many(result.me, 'round')}` : result.me ? `Your best today: ${DAILY.many(result.me, 'round')}` : 'Me Again',
    pile: done.pile ? `Done: ${DAILY.climbed(result)}` : 'Pile Up',
  };
  for (const link of document.querySelectorAll('.today a')) {
    link.classList.toggle('done', done[link.dataset.task]);
    link.querySelector('span').textContent = status[link.dataset.task];
  }
}

$('copy-result').addEventListener('click', async () => {
  const button = $('copy-result');
  const text = DAILY.text(new URL('.', location.href.split(/[?#]/)[0]).href);
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; } catch { button.textContent = 'Could not copy'; }
  setTimeout(() => { button.textContent = 'Copy result'; }, 2500);
});

show();
setInterval(show, 30000);
// Coming back from a game, or to a tab left open since yesterday.
addEventListener('pageshow', show);
document.addEventListener('visibilitychange', () => { if (!document.hidden) show(); });
