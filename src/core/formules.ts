import { BOOSTS } from '../config/boosts.ts';
import { ATELIERS, type ConfigAtelier } from '../config/ateliers.ts';
import { TRANSPORT, VENTE, type ConfigNavette } from '../config/navettes.ts';
import { etapeDe, type Cible, type Etat } from './etat.ts';
import { multiplicateurPermanent } from './etoiles.ts';
import { effets, estAutomatique, type Effets } from './managers.ts';
import { Decimal } from './nombres.ts';
import { prixDuMoment } from './regles.ts';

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
  /** Compter le boost de revenus en cours et le prix du moment dans la région. */
  boost?: boolean;
}

/** Ce qui multiplie le prix de vente du fromage : étoiles et label, puis, si le joueur est là, boost et règle de la région. */
export function multiplicateurRevenu(etat: Etat, present = true): Decimal {
  const permanent = multiplicateurPermanent(etat);
  return present ? permanent.mul((etat.boost > 0 ? BOOSTS.facteur : 1) * prixDuMoment(etat)) : permanent;
}

export function crediter(etat: Etat, gains: Decimal): void {
  etat.pieces = etat.pieces.add(gains);
  etat.gainsPartie = etat.gainsPartie.add(gains);
}

/** Débit de chaque étape. Le plus petit des trois fixe le revenu réel, boost compris. */
export function debits(etat: Etat, options: OptionsDebits = {}): Debits {
  const { seulementAuto = false, capacites = true, boost = true } = options;
  const siActive = (cible: Cible, calcul: (e: Effets) => Decimal) =>
    seulementAuto && !estAutomatique(etapeDe(etat, cible)) ? new Decimal(0) : calcul(effets(etat, cible, capacites));
  const ateliers = etat.ateliers.reduce((total, a, i) => total.add(siActive(i, (e) =>
    productionAtelier(ATELIERS[i]!, a.niveau, e.production * e.cadence))), new Decimal(0));
  const transport = siActive('transport', (e) =>
    debitNavette(TRANSPORT, etat.transport.niveau, TRANSPORT.distance * etat.ateliers.length, e));
  const vente = siActive('vente', (e) => debitNavette(VENTE, etat.vente.niveau, VENTE.distance, e));
  const plusPetit = Decimal.min(ateliers, Decimal.min(transport, vente));
  const revenu = plusPetit.mul(multiplicateurRevenu(etat, boost));
  const goulot = plusPetit.eq(ateliers) ? 'ateliers' : plusPetit.eq(transport) ? 'transport' : 'vente';
  return { ateliers, transport, vente, revenu, goulot };
}
