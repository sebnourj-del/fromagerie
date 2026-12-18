import { ATELIERS } from '../config/ateliers.ts';
import { COLLECTION } from '../config/collection.ts';
import { REGIONS, type IdRegion } from '../config/regions.ts';
import type { Etat } from './etat.ts';

type Collection = Etat['collection'];

export const ETIQUETTES_MAX = ATELIERS.length * REGIONS.length;

export const aEtiquette = (collection: Collection, region: IdRegion, atelier: number): boolean =>
  collection[region].includes(atelier);

export const nombreEtiquettes = (collection: Collection): number =>
  REGIONS.reduce((total, { id }) => total + collection[id].length, 0);

/** Vrai quand ce fromage a été réussi dans toutes les régions. */
export const estComplet = (collection: Collection, atelier: number): boolean =>
  REGIONS.every(({ id }) => aEtiquette(collection, id, atelier));

/** On part de la région la moins remplie : en début de partie, il n'y a rien à parcourir. */
export function fromagesComplets(collection: Collection): number {
  const listes = REGIONS.map(({ id }) => collection[id]);
  const courte = listes.reduce((a, b) => (b.length < a.length ? b : a));
  return courte.filter((atelier) => estComplet(collection, atelier)).length;
}

/** Multiplicateur de revenus de toute la collection. */
export const bonusCollection = (collection: Collection): number =>
  1 + COLLECTION.bonusParEtiquette * nombreEtiquettes(collection) + COLLECTION.bonusComplet * fromagesComplets(collection);

/** Range les nouvelles étiquettes de la région affichée, et renvoie les ateliers concernés. */
export function recolterEtiquettes(etat: Etat): number[] {
  const acquises = etat.collection[etat.region];
  const nouvelles: number[] = [];
  etat.ateliers.forEach(({ niveau }, i) => {
    if (niveau >= COLLECTION.niveau && !acquises.includes(i)) nouvelles.push(i);
  });
  if (nouvelles.length === 0) return nouvelles;
  acquises.push(...nouvelles);
  acquises.sort((a, b) => a - b);
  etat.lingots += COLLECTION.lingots * nouvelles.length;
  return nouvelles;
}
