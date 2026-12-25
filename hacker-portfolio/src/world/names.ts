/** What a player may be called, and the short ID next to the name. */
export const NAME_MAX = 16;

// Stems, looked for after look-alike digits are turned back into letters.
const RUDE = /fuck|shit|bitch|cunt|nigg|fagg|whore|slut|dick|penis|porn|rape|nazi|hitler|putain|salope|encul|connard|batard|merde|niqu|kahba|9ahba|zebi|zeb+i|nayek|asba|كس|زب|قحب|نيك/;
const LOOKS: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };

/** Letters, digits, single spaces, - _ and ' only. Empty when nothing usable is left. */
export function cleanName(raw: string) {
  const name = [...raw.normalize('NFKC').replace(/[^\p{L}\p{N} _'-]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').slice(0, NAME_MAX).trim();
  const bare = name.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
  return RUDE.test(bare) || RUDE.test(bare.replace(/[0134578]/g, (d) => LOOKS[d])) ? '' : name;
}

// nothing that reads as something else
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** The code of a private room, hard to guess. */
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(6))].map((n) => ABC[n % ABC.length]).join('');
/** A code as somebody typed it, or null when it can't be one. */
export const readCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').match(/^[2-9A-Z]{6}$/)?.[0] ?? null;

/** Worked out from the player's key, so that nobody can take another player's ID. */
export function tagOf(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h >>>= 0;
  let tag = '';
  for (let i = 0; i < 4; i++) { tag += ABC[h % ABC.length]; h = Math.floor(h / ABC.length); }
  return tag;
}
