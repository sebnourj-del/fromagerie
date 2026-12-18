import { ATELIERS, type ConfigAtelier } from '../config/ateliers.ts';
import { TRANSPORT, VENTE, type ConfigNavette } from '../config/navettes.ts';
import type { Etat } from './etat.ts';
import { Decimal } from './nombres.ts';

export interface Prix {
  coutBase: number;
  facteurCout: number;
}

/** Coût exact de `k` niveaux d'un coup (somme géométrique). */
export function coutCumule(prix: Prix, niveau: number, k: number): Decimal {
  const { coutBase, facteurCout: r } = prix;
  return Decimal.pow(r, niveau).mul(coutBase).mul(Decimal.pow(r, k).sub(1)).div(r - 1);
}

/** Nombre maximal de niveaux achetables avec `pieces`. */
export function niveauxAchetables(prix: Prix, niveau: number, pieces: Decimal): number {
  const { coutBase, facteurCout: r } = prix;
  const rapport = pieces.mul(r - 1).div(Decimal.pow(r, niveau).mul(coutBase));
  const k = Math.max(0, Math.floor(rapport.add(1).ln() / Math.log(r)));
  // Le logarithme peut se tromper d'un cran : on corrige avec le coût exact.
  if (coutCumule(prix, niveau, k + 1).lte(pieces)) return k + 1;
  if (k > 0 && coutCumule(prix, niveau, k).gt(pieces)) return k - 1;
  return k;
}

/** Valeur produite par seconde par un atelier. */
export function productionAtelier(config: ConfigAtelier, niveau: number): Decimal {
  return new Decimal(config.productionBase).mul(niveau);
}

/** Valeur totale portée en un trajet. */
export function capacite(config: ConfigNavette, niveau: number): Decimal {
  return Decimal.pow(config.croissance, niveau - 1).mul(config.capaciteBase * config.travailleurs);
}

/** Valeur chargée par seconde. */
export function chargement(config: ConfigNavette, niveau: number): Decimal {
  return Decimal.pow(config.croissance, niveau - 1).mul(config.chargementBase * config.travailleurs);
}

/** Débit maximal d'une navette : charge pleine / durée d'un aller-retour complet. */
export function debitNavette(config: ConfigNavette, niveau: number, distance: number): Decimal {
  const pleine = capacite(config, niveau);
  const tempsChargement = pleine.div(chargement(config, niveau)).toNumber();
  return pleine.div((2 * distance) / config.vitesse + tempsChargement);
}

export type NomEtape = 'ateliers' | 'transport' | 'vente';

export interface Debits {
  ateliers: Decimal;
  transport: Decimal;
  vente: Decimal;
  revenu: Decimal;
  goulot: NomEtape;
}

/** Débit de chaque étape. Le plus petit des trois fixe le revenu réel. */
export function debits(etat: Etat): Debits {
  const ateliers = etat.ateliers.reduce(
    (total, a, i) => total.add(productionAtelier(ATELIERS[i]!, a.niveau)), new Decimal(0));
  const transport = debitNavette(TRANSPORT, etat.transport.niveau, TRANSPORT.distance * etat.ateliers.length);
  const vente = debitNavette(VENTE, etat.vente.niveau, VENTE.distance);
  const revenu = Decimal.min(ateliers, Decimal.min(transport, vente));
  const goulot = revenu.eq(ateliers) ? 'ateliers' : revenu.eq(transport) ? 'transport' : 'vente';
  return { ateliers, transport, vente, revenu, goulot };
}
