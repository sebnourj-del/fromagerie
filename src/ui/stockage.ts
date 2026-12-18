import type { Etat } from '../core/etat.ts';
import { deserialiser, serialiser } from '../core/sauvegarde.ts';

const CLE = 'fromagerie.sauvegarde';
/** Copie d'une sauvegarde illisible, pour ne jamais l'écraser sans trace. */
const CLE_SECOURS = 'fromagerie.sauvegarde.illisible';

export type Chargement = { etat: Etat | null; probleme: string | null };

/** La dernière fenêtre ouverte prend la main : elle seule peut sauvegarder. */
export const CLE_SEANCE = 'fromagerie.seance';
const SEANCE = `${Date.now()}-${Math.random()}`;

export function prendreLaMain(): void {
  try { localStorage.setItem(CLE_SEANCE, SEANCE); } catch { /* stockage refusé : signalé à la sauvegarde */ }
}

/** Vrai si le jeu a été ouvert depuis dans un autre onglet ou dans l'application installée. */
export function ouvertAilleurs(): boolean {
  try {
    const seance = localStorage.getItem(CLE_SEANCE);
    return seance !== null && seance !== SEANCE;
  } catch {
    return false;
  }
}

/** Renvoie faux si le navigateur refuse le stockage (navigation privée, mémoire pleine…). */
export function sauver(etat: Etat): boolean {
  try {
    localStorage.setItem(CLE, serialiser(etat));
    return true;
  } catch {
    return false;
  }
}

export function charger(): Chargement {
  let texte: string | null;
  try {
    texte = localStorage.getItem(CLE);
  } catch {
    return { etat: null, probleme: 'Ce navigateur bloque la sauvegarde : ta partie ne sera pas gardée.' };
  }
  if (texte === null) return { etat: null, probleme: null };
  try {
    return { etat: deserialiser(texte), probleme: null };
  } catch {
    try { localStorage.setItem(CLE_SECOURS, texte); } catch { /* rien de plus à tenter */ }
    return { etat: null, probleme: 'Sauvegarde illisible : une copie est gardée, et une nouvelle partie commence.' };
  }
}

/** La sauvegarde ne contient que des caractères simples : btoa suffit. */
export function exporter(etat: Etat): string {
  return btoa(serialiser(etat));
}

export function importer(texte: string): Etat {
  return deserialiser(atob(texte.trim()));
}
