import { DEFIS, TYPES_DEFIS, type ConfigDefi, type TypeDefi } from '../config/defis.ts';
import type { Defi, Etat } from './etat.ts';

export const PLACES = DEFIS.lingots.length;

export const configDefi = (type: TypeDefi): ConfigDefi => TYPES_DEFIS.find((d) => d.type === type)!;

/** Quantité demandée par le défi de cette place. */
export const valeurDefi = (type: TypeDefi, place: number): number => configDefi(type).valeurs[place] ?? 1;

export function defiReussi(etat: Etat, place: number): boolean {
  const defi = etat.defis.liste[place];
  return defi !== undefined && defi.fait >= valeurDefi(defi.type, place);
}

/** Compte une action du joueur dans le défi du jour qui la demande. */
export function noter(etat: Etat, type: TypeDefi, quantite = 1): void {
  for (const [place, defi] of etat.defis.liste.entries()) {
    if (defi.type === type) defi.fait = Math.min(valeurDefi(type, place), defi.fait + quantite);
  }
}

/** Un défi n'est proposé que si le joueur connaît déjà ce qu'il demande. */
function faisable(etat: Etat, type: TypeDefi): boolean {
  if (type === 'ventes') return etat.prestiges > 0;
  if (type === 'voyages') return Object.keys(etat.ailleurs).length > 0;
  return true;
}

/** Mélange un nombre : le même jour donne toujours le même tirage. */
function melanger(n: number): number {
  let x = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  return (x ^ (x >>> 15)) >>> 0;
}

/** Trois défis de types différents, du plus facile au plus difficile. */
function tirer(etat: Etat, jour: number): Defi[] {
  const liste: Defi[] = [];
  for (let place = 0; place < PLACES; place++) {
    const choix = TYPES_DEFIS.filter(({ type, valeurs }) =>
      valeurs[place] !== null && faisable(etat, type) && !liste.some((d) => d.type === type));
    const { type } = choix[melanger(jour * PLACES + place) % choix.length]!;
    liste.push({ type, fait: 0, recupere: false });
  }
  return liste;
}

/** Verse la récompense d'un défi réussi. Le troisième de la journée donne aussi un tampon. */
export function recupererDefi(etat: Etat, place: number): { lingots: number; carte: boolean } | null {
  const { defis } = etat;
  const defi = defis.liste[place];
  if (!defi || defi.recupere || !defiReussi(etat, place)) return null;
  defi.recupere = true;
  let lingots: number = DEFIS.lingots[place]!;
  if (defis.liste.every((d) => d.recupere)) defis.tampons++;
  const carte = defis.tampons >= DEFIS.tampons;
  if (carte) {
    defis.tampons = 0;
    lingots += DEFIS.lingotsCarte;
  }
  etat.lingots += lingots;
  return { lingots, carte };
}

/**
 * Change les défis quand le jour change, et verse d'abord ceux qui étaient réussis mais oubliés.
 * Un jour de moins ne change rien : c'est un voyage vers l'ouest, pas une horloge remise à l'heure.
 * Renvoie les lingots versés.
 */
export function renouvelerDefis(etat: Etat, jour: number): number {
  const { defis } = etat;
  if (defis.liste.length > 0 && (jour === defis.jour || jour === defis.jour - 1)) return 0;
  const oublies = defis.liste.reduce((total, _, place) => total + (recupererDefi(etat, place)?.lingots ?? 0), 0);
  defis.jour = jour;
  defis.liste = tirer(etat, jour);
  return oublies;
}
