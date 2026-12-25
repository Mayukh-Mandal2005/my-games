// Without internet a game still works alone or against the computer, but a room with friends can't
// open. So everything on the start screen with the class "with-friends" rests until the internet is
// back, and the game's own note line says why.
{
  const css = document.createElement('style');
  css.textContent = `
    .with-friends[inert] { opacity: .4; }
    .offline #note:empty { display: block; }
    .offline #note:empty::before { content: 'You are offline. Rooms with friends need internet. Everything else still works.'; }`;
  document.head.append(css);
  const look = () => {
    const offline = navigator.onLine === false;
    document.documentElement.classList.toggle('offline', offline);
    for (const part of document.querySelectorAll('.with-friends')) part.inert = offline;
  };
  addEventListener('online', look); addEventListener('offline', look); look();
}
