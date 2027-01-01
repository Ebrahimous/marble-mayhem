/**
 * names.js: which names are too offensive for the leaderboard. No React.
 * useLeaderboard.js refuses them, and boards.js leaves them off the lists, because
 * someone can send a name to the database without the game.
 *
 * Real names must pass (Cassandra, Hancock, Yoshito), so a word goes in ANYWHERE
 * only if no real name or word contains it. English and Arabic; add words here.
 */

// Refused wherever they stand in a word.
const ANYWHERE = `fuck motherfuk nigger nigga faggot bitch whore asshole arsehole bullshit shithead dickhead
  cocksuck blowjob handjob bastard dildo vagina hitler pedophil paedophil sharmout sharmoot sharmut kosomak
  kosomk kusomak dumbass pedofil cumshot cumslut fvck biatch beyotch dickface cockhead wetback towelhead
  suckmy nutsack ballsack masturbat ejaculat siegheil niglet شرموط منيوك كسمك كسامك كسختك`.split(/\s+/);

// Refused only as a word of their own, or as the whole name ("bin laden" is here as binladen).
// Not here because they are names too: Adolf, Coon, Fu, Heil, Hoe, Paki, Zeb, الكس (Alex).
const ALONE = `fuk fck fuker fuking shit shits shitty shite cunt cunts dick dicks cock cocks pussy pussies penis
  porn porno slut sluts slutty wank wanker wankers twat twats ass arse asses anal anus cum tits titties boobs
  sex rape raped raper rapist nazi nazis kkk fag fags retard retards retarded tranny chink chinks jizz
  jackass asshat phuck pedo pedos milf milfs hentai horny sexy mofo stfu boobies nude nudes threesome orgasm
  incest molester spic spics gook gooks hoes nibba kys killyourself binladen osamabinladen bigdick bollocks bellend
  qahba gahba manyak manyook dayooth dayoos khanith teez
  كس زب الزب زبي طيز طيزك قحبه القحبه قحاب القحاب عرص عاهره سكس خول متناك نياك منيك ديوث لوطي خنيث خرا
  ابنالكلب ابنالقحبه`.split(/\s+/);

// Words that need their stars or digits to be recognised.
const WRITTEN = /f\*+c?k|sh\*+t|b\*+tch|c\*+nt|n\*+g+[ae*]|[qkg9]a?7ba/;

// "fuuuck" is found too, but "niger" is not "nigger": a double letter must stay double.
const stretch = word => word.replace(/(.)\1*/gu, (run, letter) => `${letter}{${[...run].length},}`);
const inside = new RegExp(ANYWHERE.map(stretch).join('|'), 'u');
const alone = new RegExp(`^(?:${[...ANYWHERE, ...ALONE].map(stretch).join('|')})$`, 'u');

const DIGITS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
const CYRILLIC = { а: 'a', е: 'e', о: 'o', с: 'c', р: 'p', х: 'x', у: 'y', к: 'k', і: 'i', т: 't' };

/** The words of a text; letters that stand alone ("f u c k") are put together. */
function wordsOf(text) {
  const words = [];
  let single = false; // the last word is made of letters that stood alone
  for (const word of text.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)) {
    const one = [...word].length === 1;
    if (one && single) words[words.length - 1] += word;
    else words.push(word);
    single = one;
  }
  return words;
}

export function isRude(name) {
  // No lookbehind in these patterns: older iPhones cannot read it, and the game would not start.
  // Plain letters: no accents, no invisible characters, no fancy alphabets.
  let plain = name.normalize('NFKD').replace(/[\p{M}\p{Cf}ـ]/gu, '').replace(/ة/g, 'ه');
  if (/[a-z]/i.test(plain)) plain = plain.replace(/[а-яі]/gi, c => CYRILLIC[c.toLowerCase()] ?? c);
  if (WRITTEN.test(plain.toLowerCase())) return true;

  const letters = text => text.replace(/[0134578@$!]/g, c => DIGITS[c]);
  const readings = [plain, letters(plain), letters(plain.replace(/[\d!]+(?=\s|$)/g, ''))];
  return readings.some((text) => {
    const words = [...wordsOf(text), ...wordsOf(text.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'))]; // also "BigAss"
    return words.some(word => inside.test(word) || alone.test(word))
      || alone.test(text.toLowerCase().replace(/[^\p{L}]/gu, '')); // "fu ck"
  });
}
