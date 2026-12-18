import { ATELIERS } from '../config/ateliers.ts';
import { MANAGERS, RECRUTEMENT, type ConfigManager, type Metier } from '../config/managers.ts';
import { TRANSPORT, VENTE } from '../config/navettes.ts';
import { etapeDe, type Cible, type Etape, type Etat, type Recrue } from './etat.ts';
import { Decimal } from './nombres.ts';

const PAR_ID = new Map(MANAGERS.map((m) => [m.id, m]));

export function configManager(id: string): ConfigManager {
  const config = PAR_ID.get(id);
  if (!config) throw new Error(`Manager inconnu : ${id}`);
  return config;
}

export const metierDe = (cible: Cible): Metier => (typeof cible === 'number' ? 'ateliers' : cible);
export const estAutomatique = (etape: Etape): boolean => etape.enPoste !== null;

export function recrueEnPoste(etape: Etape): Recrue | null {
  return etape.recrues.find((r) => r.id === etape.enPoste) ?? null;
}

/** Multiplicateurs apportés par le manager en poste (1 = aucun effet ; `cout` est un diviseur). */
export interface Effets {
  production: number;
  vitesse: number;
  force: number;
  cout: number;
  cadence: number;
}

export function effets(etape: Etape, avecCapacite = true): Effets {
  const total: Effets = { production: 1, vitesse: 1, force: 1, cout: 1, cadence: 1 };
  const recrue = recrueEnPoste(etape);
  if (!recrue) return total;
  const { passif, capacite } = configManager(recrue.id);
  total[passif.type] += passif.valeur * recrue.niveau;
  if (avecCapacite && recrue.effet > 0) total[capacite.type] *= capacite.facteur;
  return total;
}

// ---------- Recrutement ----------

/** Les trois candidats du tour en cours. */
export function candidats(etat: Etat, cible: Cible): ConfigManager[] {
  const tour = RECRUTEMENT.tours[etapeDe(etat, cible).recrutements % RECRUTEMENT.tours.length]!;
  const metier = metierDe(cible);
  return MANAGERS.filter((m) => m.metier === metier && (tour as string[]).includes(m.rarete));
}

export function coutRecrue(etat: Etat, cible: Cible, id: string): Decimal {
  const base = typeof cible === 'number' ? ATELIERS[cible]! : cible === 'transport' ? TRANSPORT : VENTE;
  const rarete = RECRUTEMENT.prixRarete[configManager(id).rarete];
  return Decimal.pow(RECRUTEMENT.facteur, etapeDe(etat, cible).recrutements).mul(base.coutManager * rarete);
}

/** Recrute un candidat. Un nouveau venu prend le poste ; un double monte d'un niveau. */
export function recruter(etat: Etat, cible: Cible, id: string): boolean {
  if (!candidats(etat, cible).some((c) => c.id === id)) return false;
  const cout = coutRecrue(etat, cible, id);
  if (cout.gt(etat.pieces)) return false;
  etat.pieces = etat.pieces.sub(cout);
  const etape = etapeDe(etat, cible);
  etape.recrutements++;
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

// ---------- Capacités ----------

export function activerCapacite(etat: Etat, cible: Cible): boolean {
  const recrue = recrueEnPoste(etapeDe(etat, cible));
  if (!recrue || recrue.recharge > 0) return false;
  const { duree, recharge } = configManager(recrue.id).capacite;
  recrue.effet = duree;
  recrue.recharge = recharge;
  return true;
}

export function avancerMinuteries(etape: Etape, secondes: number): void {
  for (const recrue of etape.recrues) {
    recrue.effet = Math.max(0, recrue.effet - secondes);
    recrue.recharge = Math.max(0, recrue.recharge - secondes);
  }
}
