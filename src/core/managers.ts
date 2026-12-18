import { ATELIERS, type ConfigAtelier } from '../config/ateliers.ts';
import { PRIX_LINGOTS } from '../config/boosts.ts';
import { MANAGERS, RECRUTEMENT, type ConfigManager, type Metier } from '../config/managers.ts';
import { TRANSPORT, VENTE, type ConfigNavette } from '../config/navettes.ts';
import { PALIERS } from '../config/paliers.ts';
import { noter } from './defis.ts';
import { etapeDe, toutesLesCibles, type Cible, type Etape, type Etat, type Recrue } from './etat.ts';
import { remisePrix } from './etoiles.ts';
import { Decimal } from './nombres.ts';
import { bonusObtenus } from './paliers.ts';
import { cadenceDuMoment, vitesseDeLaRegion } from './regles.ts';

const PAR_ID = new Map(MANAGERS.map((m) => [m.id, m]));

export function configManager(id: string): ConfigManager {
  const config = PAR_ID.get(id);
  if (!config) throw new Error(`Manager inconnu : ${id}`);
  return config;
}

export const metierDe = (cible: Cible): Metier => (typeof cible === 'number' ? 'ateliers' : cible);
export function configDe(cible: Cible): ConfigAtelier | ConfigNavette {
  return typeof cible === 'number' ? ATELIERS[cible]! : cible === 'transport' ? TRANSPORT : VENTE;
}

export const estAutomatique = (etape: Etape): boolean => etape.enPoste !== null;

export function recrueEnPoste(etape: Etape): Recrue | null {
  return etape.recrues.find((r) => r.id === etape.enPoste) ?? null;
}

/** Multiplicateurs d'une étape : paliers et manager en poste (1 = aucun effet ; `cout` est un diviseur). */
export interface Effets {
  production: number;
  vitesse: number;
  force: number;
  cout: number;
  cadence: number;
  /** Travailleurs d'une navette, paliers compris. `force` les compte déjà. */
  travailleurs: number;
}

export function effets(etat: Etat, cible: Cible, avecCapacite = true): Effets {
  const etape = etapeDe(etat, cible);
  const total: Effets = { production: 1, vitesse: 1, force: 1, cout: 1, cadence: 1, travailleurs: 1 };
  const recrue = recrueEnPoste(etape);
  if (recrue) {
    const { passif, capacite } = configManager(recrue.id);
    total[passif.type] += passif.valeur * recrue.niveau;
    if (avecCapacite && recrue.effet > 0) total[capacite.type] *= capacite.facteur;
  }
  total.cout *= remisePrix(etat);
  total.vitesse *= vitesseDeLaRegion(etat, cible);
  if (avecCapacite) total.cadence *= cadenceDuMoment(etat, cible);
  ajouterPaliers(total, cible, etape.niveau);
  return total;
}

function ajouterPaliers(total: Effets, cible: Cible, niveau: number): void {
  const bonus = bonusObtenus(metierDe(cible), niveau);
  total.production *= PALIERS.facteur ** bonus.production;
  total.vitesse *= PALIERS.facteur ** bonus.vitesse;
  const config = configDe(cible);
  if (!('travailleurs' in config)) return;
  total.travailleurs = config.travailleurs + bonus.travailleur;
  total.force *= total.travailleurs / config.travailleurs;
}

// ---------- Recrutement ----------

/** Les trois candidats du tour en cours. */
export function candidats(etat: Etat, cible: Cible): ConfigManager[] {
  const tour = RECRUTEMENT.tours[etapeDe(etat, cible).recrutements % RECRUTEMENT.tours.length]!;
  const metier = metierDe(cible);
  return MANAGERS.filter((m) => m.metier === metier && (tour as string[]).includes(m.rarete));
}

export function coutRecrue(etat: Etat, cible: Cible, id: string): Decimal {
  const rarete = RECRUTEMENT.prixRarete[configManager(id).rarete];
  return Decimal.pow(RECRUTEMENT.facteur, etapeDe(etat, cible).recrutements).mul(configDe(cible).coutManager * rarete);
}

export const coutRecrueLingots = (id: string): number => PRIX_LINGOTS.manager[configManager(id).rarete];

export type Monnaie = 'pieces' | 'lingots';

function payerRecrue(etat: Etat, cible: Cible, id: string, monnaie: Monnaie): boolean {
  if (monnaie === 'lingots') {
    if (etat.lingots < coutRecrueLingots(id)) return false;
    etat.lingots -= coutRecrueLingots(id);
    return true;
  }
  const cout = coutRecrue(etat, cible, id);
  if (cout.gt(etat.pieces)) return false;
  etat.pieces = etat.pieces.sub(cout);
  return true;
}

/** Recrute un candidat. Un nouveau venu prend le poste ; un double monte d'un niveau. */
export function recruter(etat: Etat, cible: Cible, id: string, monnaie: Monnaie = 'pieces'): boolean {
  if (!candidats(etat, cible).some((c) => c.id === id)) return false;
  if (!payerRecrue(etat, cible, id, monnaie)) return false;
  const etape = etapeDe(etat, cible);
  etape.recrutements++;
  etat.recrutementsTotal++;
  noter(etat, 'recrutements');
  const double = etape.recrues.find((r) => r.id === id);
  if (double) double.niveau++;
  else {
    etape.recrues.push({ id, niveau: 1, effet: 0, recharge: 0 });
    etape.enPoste = id;
  }
  return true;
}

export function mettreEnPoste(etat: Etat, cible: Cible, id: string): boolean {
  const etape = etapeDe(etat, cible);
  if (!etape.recrues.some((r) => r.id === id)) return false;
  etape.enPoste = id;
  return true;
}

/** Amélioration « Équipe de départ » : un manager commun offert aux premières étapes ouvertes. */
export function placerEquipeDeDepart(etat: Etat): void {
  for (const cible of toutesLesCibles(etat).slice(0, etat.ameliorations.equipe)) {
    const etape = etapeDe(etat, cible);
    if (etape.recrues.length > 0) continue;
    const { id } = MANAGERS.find((m) => m.metier === metierDe(cible) && m.rarete === 'commun')!;
    etape.recrues.push({ id, niveau: 1, effet: 0, recharge: 0 });
    etape.enPoste = id;
  }
}

// ---------- Capacités ----------

export function activerCapacite(etat: Etat, cible: Cible): boolean {
  const recrue = recrueEnPoste(etapeDe(etat, cible));
  if (!recrue || recrue.recharge > 0) return false;
  const { duree, recharge } = configManager(recrue.id).capacite;
  recrue.effet = duree;
  recrue.recharge = recharge;
  etat.capacitesLancees++;
  noter(etat, 'capacites');
  return true;
}

const apresAttente = (reste: number, secondes: number) => Math.max(0, reste - secondes);

/** Fait passer le temps sur les capacités des managers de la région affichée. */
export function avancerCapacites(etat: Etat, secondes: number): void {
  for (const cible of toutesLesCibles(etat)) {
    for (const recrue of etapeDe(etat, cible).recrues) {
      recrue.effet = apresAttente(recrue.effet, secondes);
      recrue.recharge = apresAttente(recrue.recharge, secondes);
    }
  }
}

/** Fait passer le temps sur toutes les minuteries du jeu. */
export function avancerMinuteries(etat: Etat, secondes: number): void {
  avancerCapacites(etat, secondes);
  etat.rechargeDoubler = apresAttente(etat.rechargeDoubler, secondes);
  etat.boost = apresAttente(etat.boost, secondes);
  etat.rechargeBoost = apresAttente(etat.rechargeBoost, secondes);
  etat.eruption = apresAttente(etat.eruption, secondes);
  etat.rechargeEruption = apresAttente(etat.rechargeEruption, secondes);
}
