// A name for every player. NAME(typed) gives back what they typed, or a funny one if they typed
// nothing: "Soggy Samosa", not "Player 2". The funny name is kept in the browser, so the same
// person is Soggy Samosa in every game and on every visit, until they type a name of their own.
// Two words of at most 12 letters together, because that is what the shortest name box allows.
{
  const HOW = 'Angry Baggy Bored Bossy Bouncy Broke Bumpy Chatty Cheeky Chunky Clumsy Cranky Crispy Desi Disco Dizzy Drama Epic Extra Fancy Filmi Fluffy Funky Fuzzy Giddy Goofy Grumpy Hangry Hyper Itchy Jazzy Jolly Jumpy Lazy Lost Loud Lucky Mega Messy Moody Nerdy Ninja Noisy Nosy Plump Posh Proud Puffy Quirky Rogue Royal Rusty Salty Sassy Shady Shy Silly Sleepy Smug Sneaky Soggy Spicy Tiny Turbo Wobbly Zesty'.split(' ');
  const WHAT = 'Badger Bagel Banana Biryani Biscuit Burger Cactus Camel Chai Chilli Cookie Coconut Donkey Donut Dosa Gulab Gecko Ghee Goat Golgappa Hippo Idli Jalebi Kebab Kulfi Laddu Lassi Lemon Lizard Llama Lobster Mango Meerkat Moose Momo Muffin Naan Nacho Noodle Otter Pakora Panda Papad Papaya Parrot Penguin Pickle Pigeon Poodle Potato Pretzel Puffin Raita Rasgulla Samosa Sock Toaster Tomato Turnip Vada Waffle Walrus Wombat Yak Yeti'.split(' ');
  const LONGEST = 12, KEY = 'peak.nickname';
  const invent = (rnd = Math.random) => { for (;;) { const name = `${HOW[Math.floor(rnd() * HOW.length)]} ${WHAT[Math.floor(rnd() * WHAT.length)]}`; if (name.length <= LONGEST) return name; } };
  let funny;
  const mine = () => {
    if (funny) return funny;
    try { funny = localStorage.getItem(KEY); } catch {}
    if (!funny) { funny = invent(); try { localStorage.setItem(KEY, funny); } catch {} }
    return funny;
  };
  // NAME.last is the name in use on this page (count.js wants it).
  globalThis.NAME = typed => NAME.last = String(typed ?? '').trim() || mine();
  Object.assign(NAME, { last: '', invent });
}
