// What may be said in the chat. Kept simple and strict: a refused message can be written again, a harmful one can't be unseen.

/** One line of plain text without invisible characters. */
export const tidy = (v: unknown, n: number) => String(v ?? "").normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/[\p{Cc}\u2028\u2029]/gu, " ").replace(/\p{M}{3,}/gu, "").replace(/\s+/g, " ").trim().slice(0, n);

const TLD = "com|net|org|io|gg|ru|cn|xyz|top|shop|site|app|dev|ai|me|co|info|link|click|my|id|sg|online|store|live|tv|ly|be|gl|to|cc|vip|bet|club|fun|page|games?";
const LINK = new RegExp(`https?:|www\\s*\\.|\\b[a-z0-9-]{2,}(?:\\.(?:${TLD})|\\s?(?:\\.|\\(dot\\)|\\[dot\\]|\\sdot\\s)\\s?(?:com|net|org|gg|xyz))(?![a-z])(?=$|[\\s/:?#.,!)])`, "i");
const CONTACT = /\S@\S|(^|\s)@\w{3,}|\b(whats\s?app|wasap|telegram|we\s?chat|snap\s?chat|discord|line id|no\.? ?(tel|hp|wa))\b/i;
/** Eight digits in a row, or spaced ones that start like a phone number. */
const phone = (s: string) => /\d{8,}|(?:\+|(?<!\d)[06])[\s().-]*(?:\d[\s().+-]*){8,}/.test(s);

// Rude words in English, Malay and Indonesian. STEMS also match longer forms; WORDS only the whole word, so harmless words that contain one stay allowed.
const STEMS = ["fuck", "motherf", "bitch", "nigg", "faggot", "cunt", "whore", "slut", "porn", "pukimak", "kontol", "memek", "ngentot", "bangsat", "bajingan", "pepek", "lancap", "jembut", "goblok", "rapist"];
const WORDS = ["shit", "bullshit", "dick", "cock", "pussy", "asshole", "bastard", "retard", "retarded", "rape", "nude", "nudes", "sex", "sexy", "kys", "wtf", "stfu", "fag", "puki", "babi", "sial", "sialan", "butoh", "burit", "kimak", "cibai", "jubo", "lahanat", "haramjadah", "bodoh", "bangang", "anjing", "anjir", "tolol", "asu", "jancok", "perek", "lonte", "pelacur", "bugil", "bokep", "pantek", "keling"];
const PHRASES = /\bkill (your|ur) ?self\b|\bpergi mati\b|\bsend (me )?(pics?|photos?)\b|\bhow old (are|r) (you|u)\b|\bumur (kau|awak|kamu|lu|berapa)\b|\bwhere do (you|u) live\b/;
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };
export function rude(s: string) {
  const low = s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""), plain = low.replace(/[013457@$!](?=\S*[a-z])|(?<=[a-z]\S*)[013457@$!]/g, c => LEET[c]);
  const joined = plain.replace(/\b(?:[a-z][\s.*_-]+){2,}[a-z]\b/g, m => m.replace(/[^a-z]/g, ""));      // "f u c k"
  const words = joined.split(/[^a-z]+/).filter(Boolean), short = (w: string) => w.replace(/(.)\1+/g, "$1"), stems = STEMS.map(short), whole = new Set([...WORDS, ...WORDS.map(short).filter(w => w.length > 3)]);
  return PHRASES.test(low) || /\b(f[^a-z\s]{1,2}c?k|s[^a-z\s]i?t|b[^a-z\s]tch)/.test(low) || words.some(w => whole.has(w) || (/(.)\1\1/.test(w) && whole.has(short(w))) || stems.some(x => short(w).startsWith(x)));
}
/** Why a message can't be posted, or null when it can. */
export const refuse = (s: string): "link" | "contact" | "rude" | null => LINK.test(s) ? "link" : CONTACT.test(s) || phone(s) ? "contact" : rude(s) ? "rude" : null;
/** A nickname: letters, numbers and spaces. Nobody can pose as the people who run the site. */
export function nickname(v: unknown, host: boolean) { const n = tidy(v, 40).replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 16); return !n || refuse(n) || (!host && /livgame|admin|moderator|\bmod\b|owner|official|staff/i.test(n)) ? "" : n; }
