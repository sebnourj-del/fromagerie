import Decimal from 'break_infinity.js';

export { Decimal };

const UNITES = ['', 'K', 'M', 'Md'];

/** Rang de mille → suffixe : K, M, Md, puis aa, ab… az, ba… zz, aaa… */
function suffixe(rang: number): string {
  const unite = UNITES[rang];
  if (unite !== undefined) return unite;
  let reste = rang - UNITES.length;
  let longueur = 2;
  while (reste >= 26 ** longueur) {
    reste -= 26 ** longueur;
    longueur++;
  }
  let lettres = '';
  for (let i = 0; i < longueur; i++) {
    lettres = String.fromCharCode(97 + (reste % 26)) + lettres;
    reste = Math.floor(reste / 26);
  }
  return lettres;
}

/** Garde un chiffre après la virgule, sauf s'il vaut zéro. */
function avecVirgule(valeur: number): string {
  return String(Math.floor(valeur * 10 + 1e-6) / 10).replace('.', ',');
}

/** 1234 → « 1,2 K ». Arrondi vers le bas : on n'affiche jamais plus que ce qu'on a. */
export function formater(n: Decimal): string {
  if (n.lt(1000)) {
    const v = n.toNumber();
    if (v < 999.999999) return v < 10 ? avecVirgule(v) : String(Math.floor(v + 1e-6));
  }
  let rang = Math.max(0, Math.floor(n.exponent / 3));
  let valeur = n.mantissa * 10 ** (n.exponent - rang * 3);
  // 999,9999999 K s'écrit « 1 M », pas « 1000 K ».
  if (valeur >= 999.999999) { valeur = 1; rang++; }
  return `${avecVirgule(valeur)} ${suffixe(rang)}`;
}

/** Un prix est arrondi vers le haut : on n'affiche jamais moins que ce qu'il faut. */
export function formaterPrix(n: Decimal): string {
  if (n.lt(1000)) return formater(n.ceil());
  const pas = Decimal.pow(10, Math.floor(n.exponent / 3) * 3 - 1);
  return formater(n.div(pas).sub(1e-6).ceil().mul(pas));
}

export function formaterDuree(secondes: number): string {
  const s = Math.max(1, Math.ceil(secondes));
  if (s < 60) return `${s} s`;
  if (s <= 59 * 60) return `${Math.ceil(s / 60)} min`;
  if (s <= 23 * 3600) return `${Math.ceil(s / 3600)} h`;
  const jours = Math.ceil(s / 86400);
  return jours < 1000 ? `${jours} j` : '+999 j';
}

/** Durée écoulée, à la minute près : « 2 h 10 min ». */
export function formaterTemps(secondes: number): string {
  const minutes = Math.max(1, Math.floor(secondes / 60));
  const heures = Math.floor(minutes / 60);
  if (heures >= 48) return `${Math.floor(heures / 24)} jours`;
  if (heures === 0) return `${minutes} min`;
  return minutes % 60 === 0 ? `${heures} h` : `${heures} h ${minutes % 60} min`;
}
