// Names are the only thing strangers can write in this game, so they are checked here, on the
// server. Real names come first: Akshit, Harshit, Nazia and Claude must all get through.
var PU = globalThis.PU || (globalThis.PU = {});
{
  // Anywhere in a name.
  const ANYWHERE = /fuck|fuk|phuck|cunt|nigg|faggot|bitch|whore|slut|bulshit|bullshit|shity|shithe|asshole|ashole|motherf|pussy|pusy|dildo|blowjob|jizz|rapist|hitler|heilh|kkk|pedoph|killyou|killur|madarch|maderch|m[ao]therch|b[eh]*[ae]*nch?[ouw]+d|behench|bh?os[ae]*dik|bh?osad|bsdk|ch(u|oo)ti?ya|gandu$|gaandu|lawd[ae]|lavd[ae]|loda$|lodu$|jhant|चूत|चुत|भोसड|मादरच|बहनच|रंडी|गांड|लंड|लौड/;
  // Only when it is the whole name, because real names contain these.
  const WHOLE = /^(shit+[sy]?|nazi+s?|rape[rds]?|randi+|lund+|laud[ae]|chut+|gand+|gaand+|porn.*|sex.*|cock+s?|dick(head)?|penis|vagina|boob(s|ies)?|tits?|tity|anal|cum+|fag+s?|twat|wank.*|nudes?|isis|kill|suicide|kys|admin|moderator|official|harami+)$/;
  const LOOKS_LIKE = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i', '+': 't' };

  const bad = raw => {
    const flat = raw.toLowerCase().replace(/[0134578@$!|+]/g, c => LOOKS_LIKE[c]).replace(/[^\p{L}\p{M}]/gu, '');
    // Letters from other alphabets that pass for ours, mixed in to slip by
    if (/[a-z]/.test(flat) && /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Cherokee}\p{Script=Armenian}]/u.test(flat)) return true;
    const plain = flat.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), once = plain.replace(/(.)\1+/gu, '$1');
    return [plain, once].some(s => ANYWHERE.test(s) || WHOLE.test(s));
  };

  PU.cleanName = n => {
    const raw = String(n ?? '').slice(0, 60).normalize('NFKC'), s = raw.replace(/[^\p{L}\p{N}\p{M} ._'-]/gu, '').replace(/\p{M}{3,}/gu, m => m.slice(0, 2)).replace(/\s+/g, ' ').trim().slice(0, 12).trim();
    return !s || bad(raw) || bad(s) ? 'Nobody' : s;
  };
}
