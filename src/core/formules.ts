import { ATELIERS, type ConfigAtelier } from '../config/ateliers.ts';
import { TRANSPORT, VENTE, type ConfigNavette } from '../config/navettes.ts';
import type { Etape, Etat } from './etat.ts';
import { effets, estAutomatique, type Effets } from './managers.ts';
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
export function productionAtelier(config: ConfigAtelier, niveau: number, bonus = 1): Decimal {
  return new Decimal(config.productionBase).mul(niveau).mul(bonus);
}

/** Valeur totale portée en un trajet. */
export function capacite(config: ConfigNavette, niveau: number, force = 1): Decimal {
  return Decimal.pow(config.croissance, niveau - 1).mul(config.capaciteBase * config.travailleurs * force);
}

/** Valeur chargée par seconde. */
export function chargement(config: ConfigNavette, niveau: number, force = 1): Decimal {
  return Decimal.pow(config.croissance, niveau - 1).mul(config.chargementBase * config.travailleurs * force);
}

/** Débit maximal d'une navette : charge pleine / durée d'un aller-retour complet. */
export function debitNavette(config: ConfigNavette, niveau: number, distance: number, bonus?: Effets): Decimal {
  const { force = 1, vitesse = 1, cadence = 1 } = bonus ?? {};
  const pleine = capacite(config, niveau, force);
  const tempsChargement = pleine.div(chargement(config, niveau, force)).toNumber();
  return pleine.mul(cadence).div((2 * distance) / (config.vitesse * vitesse) + tempsChargement);
}

export type NomEtape = 'ateliers' | 'transport' | 'vente';

export interface Debits {
  ateliers: Decimal;
  transport: Decimal;
  vente: Decimal;
  revenu: Decimal;
  goulot: NomEtape;
}

interface OptionsDebits {
  /** Ne compter que les étapes qui ont un manager. */
  seulementAuto?: boolean;
  /** Compter les capacités actives en ce moment. */
  capacites?: boolean;
}

/** Débit de chaque étape. Le plus petit des trois fixe le revenu réel. */
export function debits(etat: Etat, { seulementAuto = false, capacites = true }: OptionsDebits = {}): Debits {
  const siActive = (etape: Etape, calcul: (e: Effets) => Decimal) =>
    seulementAuto && !estAutomatique(etape) ? new Decimal(0) : calcul(effets(etape, capacites));
  const ateliers = etat.ateliers.reduce((total, a, i) => total.add(siActive(a, (e) =>
    productionAtelier(ATELIERS[i]!, a.niveau, e.production * e.cadence))), new Decimal(0));
  const transport = siActive(etat.transport, (e) =>
    debitNavette(TRANSPORT, etat.transport.niveau, TRANSPORT.distance * etat.ateliers.length, e));
  const vente = siActive(etat.vente, (e) => debitNavette(VENTE, etat.vente.niveau, VENTE.distance, e));
  const revenu = Decimal.min(ateliers, Decimal.min(transport, vente));
  const goulot = revenu.eq(ateliers) ? 'ateliers' : revenu.eq(transport) ? 'transport' : 'vente';
  return { ateliers, transport, vente, revenu, goulot };
}
