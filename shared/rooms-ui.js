// The same two choices on every start screen with rooms: create a room, or join one.
// The code box only appears for somebody who says they want to join. A friend's invite link shows one
// button that joins, with a small link to join a different room. Each game styles its own buttons.
const roomChoice = (() => {
  const css = document.createElement('style');
  css.textContent = `
    .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .pair.linked { grid-template-columns: 1fr; }
    .pair:not(.linked) button { padding-inline: 6px; font-size: clamp(16px, 4.7vw, 21px); }
    .pair.linked #showJoin { background: none; border: 0; box-shadow: none; color: inherit; font-family: inherit; font-size: 15px; font-weight: 700; text-align: center; text-decoration: underline; min-height: 36px; padding: 4px; transform: none; }`;
  document.head.append(css);

  const $ = id => document.getElementById(id), pair = $('showJoin').parentElement;
  const open = on => { $('joinBox').hidden = !on; $('showJoin').setAttribute('aria-expanded', on); };
  $('showJoin').addEventListener('click', () => { open($('joinBox').hidden); $('note').textContent = ''; if (!$('joinBox').hidden) $('code').focus(); });
  // Enter joins when a code is being typed, and never starts something else by mistake.
  for (const id of ['code', 'name']) $(id)?.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || $('joinBox').hidden || id === 'name' && !$('code').value.trim()) return;
    e.preventDefault(); $('joinBox').querySelector('button').click();
  });
  // code: the room of the invite link this page was opened with, or ''.
  const invited = code => {
    pair.classList.toggle('linked', !!code); $('showJoin').textContent = code ? 'Join a different room' : 'Join a room';
    $('code').value = ''; $('code').placeholder = code ? 'Another room code' : 'Room code'; open(false);
  };
  return { open, invited };
})();
