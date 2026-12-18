import { nouvellePartie, type Etat, type Partie } from './etat.ts';
import type { IdRegion } from '../config/regions.ts';
import { caisseDeDepart, configRegion } from './etoiles.ts';
import { placerEquipeDeDepart } from './managers.ts';
import { Decimal } from './nombres.ts';
import { calmerRegion } from './regles.ts';

/** Étoiles gagnées si on vendait maintenant. Rien sous le seuil de la région. */
export function etoilesPossibles({ gainsPartie, region }: Pick<Etat, 'gainsPartie' | 'region'>): Decimal {
  const { k, seuil } = configRegion(region);
  if (gainsPartie.lt(seuil)) return new Decimal(0);
  return gainsPartie.div(seuil).sqrt().mul(k).add(1e-9).floor();
}

/** Gains de la partie nécessaires pour obtenir ce nombre d'étoiles. */
export function gainsPourEtoiles(etoiles: Decimal, region: IdRegion): Decimal {
  const { k, seuil } = configRegion(region);
  return Decimal.max(etoiles.div(k).pow(2), 1).mul(seuil);
}

/** Une fromagerie neuve, avec la caisse de départ. L'équipe se place ensuite avec `placerEquipeDeDepart`. */
export const partieDeDepart = (etat: Etat, etoiles: Decimal): Partie =>
  ({ ...nouvellePartie(), pieces: caisseDeDepart(etat.ameliorations.caisse), etoiles });

/** Vend la fromagerie de la région : elle repart de zéro. Étoiles, lingots, objectifs et autres régions restent. */
export function vendreFromagerie(etat: Etat): Decimal {
  const gagnees = etoilesPossibles(etat);
  if (gagnees.lte(0)) return gagnees;
  Object.assign(etat, partieDeDepart(etat, etat.etoiles.add(gagnees)));
  etat.prestiges++;
  calmerRegion(etat);
  placerEquipeDeDepart(etat);
  return gagnees;
}
