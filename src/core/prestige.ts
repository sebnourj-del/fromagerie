import { nouvellePartie, type Etat, type Partie } from './etat.ts';
import { facteurEtoiles } from './cave.ts';
import { noter } from './defis.ts';
import { caisseDeDepart, configRegion } from './etoiles.ts';
import { placerEquipeDeDepart } from './managers.ts';
import { Decimal } from './nombres.ts';
import { calmerRegion } from './regles.ts';

type Vendeur = Pick<Etat, 'region' | 'cave'>;

/** Étoiles d'une vente juste au seuil, cave comprise. */
const etoilesAuSeuil = (etat: Vendeur): number => configRegion(etat.region).k * facteurEtoiles(etat);

/** Étoiles gagnées si on vendait maintenant. Rien sous le seuil de la région. */
export function etoilesPossibles(etat: Vendeur & Pick<Etat, 'gainsPartie'>): Decimal {
  const { gainsPartie } = etat;
  const { seuil } = configRegion(etat.region);
  if (gainsPartie.lt(seuil)) return new Decimal(0);
  return gainsPartie.div(seuil).sqrt().mul(etoilesAuSeuil(etat)).add(1e-9).floor();
}

/** Gains de la partie nécessaires pour obtenir ce nombre d'étoiles. */
export function gainsPourEtoiles(etoiles: Decimal, etat: Vendeur): Decimal {
  return Decimal.max(etoiles.div(etoilesAuSeuil(etat)).pow(2), 1).mul(configRegion(etat.region).seuil);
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
  noter(etat, 'ventes');
  calmerRegion(etat);
  placerEquipeDeDepart(etat);
  return gagnees;
}
