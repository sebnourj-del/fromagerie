import { AMELIORATIONS, EFFETS_ETOILES, PRESTIGE, type ConfigAmelioration, type IdAmelioration } from '../config/prestige.ts';
import type { Etat } from './etat.ts';
import { Decimal } from './nombres.ts';

/** Ce que les étoiles et leurs améliorations changent en permanence. */

export function configAmelioration(id: IdAmelioration): ConfigAmelioration {
  return AMELIORATIONS.find((a) => a.id === id)!;
}

/** Les étoiles dépensées comptent toujours dans le bonus. */
export function bonusEtoiles(etat: Etat): Decimal {
  return etat.etoiles.mul(PRESTIGE.bonusParEtoile).add(1);
}

export function multiplicateurPermanent(etat: Etat): Decimal {
  return bonusEtoiles(etat).mul(1 + EFFETS_ETOILES.ventes * etat.ameliorations.ventes);
}

export const remisePrix = (etat: Etat): number => 1 + EFFETS_ETOILES.prix * etat.ameliorations.prix;

export const plafondHorsLigneS = (etat: Etat): number =>
  EFFETS_ETOILES.horsLigneH[etat.ameliorations.horsLigne]! * 3600;

export function caisseDeDepart(niveau: number): Decimal {
  const { base, facteur } = EFFETS_ETOILES.caisse;
  return niveau === 0 ? new Decimal(0) : Decimal.pow(facteur, niveau - 1).mul(base);
}

export const etoilesDisponibles = (etat: Etat): Decimal => etat.etoiles.sub(etat.etoilesDepensees);

/** Prix du niveau suivant, ou null au maximum. */
export function coutAmelioration(etat: Etat, id: IdAmelioration): number | null {
  const { cout, facteur, max } = configAmelioration(id);
  const niveau = etat.ameliorations[id];
  return niveau >= max ? null : Math.ceil(cout * facteur ** niveau);
}

export function acheterAmelioration(etat: Etat, id: IdAmelioration): boolean {
  const cout = coutAmelioration(etat, id);
  if (cout === null || etoilesDisponibles(etat).lt(cout)) return false;
  etat.etoilesDepensees = etat.etoilesDepensees.add(cout);
  etat.ameliorations[id]++;
  return true;
}
