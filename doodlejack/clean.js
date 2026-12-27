// For rooms of strangers: takes swearing, links, phone numbers and handles out of names and chat.
// It catches the common English and Hindi words and simple disguises, not everything: that is what
// the report button is for.
var DJ = globalThis.DJ || (globalThis.DJ = {});
{
  // `ANY` is bad anywhere inside a word. `WHOLE` only as the whole word, so "class" and "grape" stay.
  const ANY = /fuck|motherf|bitch|cunt|nigg|faggot|whore|slut|porn|dickhead|asshole|blowjob|wank|bhosd|bhosr|chutiy|chutia|madarch|maderch|behench|bhench|bhenc|gandu|gaandu|lavde|lawde|lauda|loude|randi(?!sh)|harami|jhaat|chodu|chudai|chodna/;
  const WHOLE = new Set('arse,ass,bastard,boob,boobs,cock,cum,dick,dildo,fag,kike,nude,nudes,penis,pussy,rape,rapist,retard,sex,sexy,shit,tits,vagina,xxx,bc,mc,bsdk,chod,choot,chut,gand,gaand,lund,lodu,rand,kys,suicide'.split(','));
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
  const bad = word => {
    const w = word.toLowerCase().replace(/[013457@$]|!(?=\p{L})/gu, c => LEET[c]).replace(/[^\p{L}]/gu, '');
    return [w, w.replace(/(.)\1+/g, '$1'), w.replace(/(.)\1{2,}/g, '$1$1')].some(v => WHOLE.has(v) || ANY.test(v));
  };
  const CONTACT = /\S+@\S+\.\S+|(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|in|net|org|io|me|gg|ly|co|app|xyz)\b\S*|(?<![\w@])@\w{3,}|(?:\+?\d[\s().-]?){7,}\d/gi;
  DJ.clean = text => String(text)
    .replace(CONTACT, '***')
    .replace(/(?<!\p{L})\p{L}(?:[\s.*_-]+\p{L}(?!\p{L})){2,}/gu, run => bad(run.replace(/[\s.*_-]/g, '')) ? '***' : run) // s p a c e d out
    .replace(/[^\s,]+/g, word => bad(word) ? '***' : word);
}
if (typeof module !== 'undefined') module.exports = DJ;
