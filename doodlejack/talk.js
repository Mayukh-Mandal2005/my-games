// What a computer player makes of chat that is not just a guess, and what it says back.
// Plain pattern matching, in English and Hinglish: nothing typed leaves the game.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  // "is it a cat?" and "maybe the cat" are both a try at "cat".
  DJ.bare = text => String(text).trim()
    .replace(/^(?:(?:oh|umm?|hmm+)[\s,]+)?(?:is (?:it|this|that)|it ?is|it'?s|it’s|i think(?: (?:it'?s|it is))?|maybe|that'?s|looks like)\s+/i, '')
    .replace(/^(?:a|an|the)\s+/i, '').replace(/[?!.…\s]+$/, '');
  // Other names for a word in the game. Saying one gets a nudge, not the points.
  DJ.SAME = {
    airplane: 'plane,aeroplane', bicycle: 'cycle,bike', motorbike: 'bike', television: 'tv,telly', phone: 'mobile,cellphone,smartphone', rabbit: 'bunny', dog: 'puppy,doggy', cat: 'kitten,kitty', mouse: 'rat',
    sofa: 'couch', fridge: 'refrigerator', dustbin: 'trash can,bin', torch: 'flashlight', trousers: 'pants,jeans', sweater: 'jumper', airport: 'aerodrome', 'police officer': 'police,cop,policeman', robber: 'thief',
    car: 'vehicle', ship: 'boat', 'sailing boat': 'boat,ship', burger: 'hamburger', doughnut: 'donut', 'auto rickshaw': 'auto,rickshaw,tuktuk', 'double decker bus': 'bus', house: 'home', woodpecker: 'bird', child: 'kid',
  };
  const INTENTS = [
    ['bot', /\b(?:(?:are|r) (?:you|u|yu) (?:a |an )?(?:bot|computer|human|real|robot|ai|person)|(?:you|u)(?:'re|’re| are) (?:a )?(?:bot|robot)|bot (?:ho|hai)|insaan)\b/i],
    ['how', /\bhow (?:are|r) (?:you|u)\b|\bkaise (?:ho|hai)\b|\bwh?at'?s ?up\b|\bwassup\b/i],
    ['who', /\b(?:your|ur) name\b|\bwho (?:are|r) (?:you|u)\b|\btera naam\b/i],
    ['hello', /^(?:hi+|hey+|hello+|helo|yo|hola|namaste|sup)\b/i],
    ['bye', /\b(?:bye+|gtg|good ?night|see (?:you|ya))\b/i],
    ['thanks', /\b(?:thanks|thank you|thx|ty|shukriya|dhanyavad)\b/i],
    ['redraw', /\b(?:redraw|draw (?:it )?again|draw again|another (?:way|one)|change (?:it|the drawing)|something else|start over|dobara|(?:fir|phir) se)\b/i],
    ['colour', /\b(?:colou?r (?:it|this|please|pls)|add (?:some )?colou?r|paint it|rang (?:do|bharo))\b/i],
    ['bigger', /\b(?:bigger|thicker|bolder|clearer|can'?t see|too small)\b/i],
    ['hint', /\b(?:hint|clue|help|tell (?:me|us)|bata ?(?:do|na)?)\b/i],
    ['confused', /\b(?:what(?:'?s| is| even is) (?:it|this|that)|wtf|no idea|idk|dunno|confus\w*|don'?t (?:know|get)|kya (?:hai|h|tha)|samajh)\b/i],
    ['mock', /\b(?:bad|worst|terrible|ugly|trash|rubbish|bakwas|useless|stupid|dumb|noob|cheat\w*|ghatiya)\b/i],
    ['praise', /\b(?:nice|good|great|awesome|wow|cool|amazing|love (?:it|this)|mast|badhiya|well done|gg|sahi|op)\b/i],
    ['laugh', /\b(?:lol|lmao|rofl|(?:ha){2,}\w*|xd)\b|😂|🤣/i],
  ];
  DJ.intent = text => INTENTS.find(([, like]) => like.test(text))?.[0] || (/\?\s*$/.test(text) ? 'asked' : null);

  // `artist` is for the one who is drawing, `any` for everyone else.
  DJ.REPLIES = {
    bot: { any: ['yep, computer player. still want to win', 'computer player, yes. no hands, just vibes', 'computer player, guilty. be gentle'] },
    how: { any: ['all good! you?', 'great, apart from my drawing skills', 'mast. you?', 'warming up my guessing finger'] },
    who: { any: ['i’m {me}, a computer player', '{me}! computer player, at your service'] },
    hello: { any: ['hi {you}!', 'hey {you}', 'heyy, good luck', 'hello hello'] },
    bye: { any: ['bye {you}!', 'leaving already?', 'see you, {you}'] },
    thanks: { any: ['anytime', 'you’re welcome', ':)'] },
    redraw: { artist: ['ok ok, another way', 'fine, starting again', 'sure, watch this'], any: ['yes, draw it again', 'agreed, one more time'] },
    colour: { artist: ['ok, colour coming', 'good idea, hang on'], any: ['colour would help, yes'] },
    bigger: { artist: ['ok, going over it', 'making it bolder, wait'], any: ['bigger please, yes'] },
    hint: { artist: ['no words from me! watch the drawing', 'can’t tell you, but look closely', 'my lips are sealed. my pen is not'], any: ['if i knew, i’d have typed it', 'ask the artist, i’m stuck too'] },
    confused: { artist: ['hang on, it gets better', 'wait for it...', 'ok, watch this bit', 'it makes sense in my head'], any: ['same here', 'no clue yet either', 'i was about to ask that'] },
    mock: { artist: ['rude. accurate, but rude', 'hey, i tried my best', 'you draw it next then'], any: ['harsh!', 'be nice, {you}', 'says who?'] },
    praise: { artist: ['thank you, {you}!', 'finally, an art lover', 'aww, thanks'], any: ['right?', 'agreed', 'good one'] },
    laugh: { any: ['haha', 'lol', 'don’t laugh, this is serious', '😂'] },
    asked: { artist: ['can’t say, keep guessing!', 'hmm, i’ll let the drawing answer'], any: ['good question', 'no idea, honestly', 'hmm, maybe?'] },
    warm: { artist: ['not “{said}”, but you’re warm', '“{said}”... close-ish!', 'ooh, you’re on the right track'] },
    part: { artist: ['you’ve got part of it!', 'yes, something like that. there’s more', 'half way there!'] },
    other: { artist: ['“{said}”? does it look like that?', 'haha, no, not “{said}”', 'not “{said}”, sorry'] },
    after: { artist: ['could you tell it was “{word}”?', 'that was my best “{word}”, promise', 'ok, “{word}” is harder than it looks'], any: ['ohh, “{word}”!', 'gg', 'that was a tough one', 'i should have got that', 'nice round'] },
  };
}
if (typeof module !== 'undefined') module.exports = DJ;
