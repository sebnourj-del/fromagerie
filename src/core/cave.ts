import { AFFINAGE, CAVE, EFFETS_CAVE, type ConfigCave, type IdCave } from '../config/affinage.ts';
import type { Etat } from './etat.ts';
import type { Decimal } from './nombres.ts';

/** Ce que les meules affinées et la cave changent pour toujours. */

type AvecCave = Pick<Etat, 'cave'>;

export const configCave = (id: IdCave): ConfigCave => CAVE.find((c) => c.id === id)!;

/** Les meules comptent toujours dans le bonus, même dépensées. */
export const bonusMeules = (meules: Decimal): Decimal => meules.mul(AFFINAGE.bonusParMeule).add(1);

export const facteurEtoiles = ({ cave }: AvecCave): number => 1 + EFFETS_CAVE.selection * cave.selection;

/** Multiplie l'effet de la règle de chaque région. */
export const forceTerroir = ({ cave }: AvecCave): number => 1 + EFFETS_CAVE.terroir * cave.terroir;

export const niveauxRetenus = ({ cave }: AvecCave): number => EFFETS_CAVE.memoire * cave.memoire;

export const diviseurRegions = ({ cave }: AvecCave): number => EFFETS_CAVE.renommee ** cave.renommee;

export const meulesDisponibles = (etat: Etat): Decimal => etat.meules.sub(etat.meulesDepensees);

/** Prix du niveau suivant, ou null au maximum. */
export function coutCave(etat: Etat, id: IdCave): number | null {
  const { cout, facteur, max } = configCave(id);
  return etat.cave[id] >= max ? null : Math.ceil(cout * facteur ** etat.cave[id]);
}

export function acheterCave(etat: Etat, id: IdCave): boolean {
  const cout = coutCave(etat, id);
  if (cout === null || meulesDisponibles(etat).lt(cout)) return false;
  etat.meulesDepensees = etat.meulesDepensees.add(cout);
  etat.cave[id]++;
  return true;
}
