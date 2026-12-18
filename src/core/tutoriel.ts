import { estAutomatique } from './managers.ts';
import { etapeDe, toutesLesCibles, type Etat } from './etat.ts';

const aVendu = (etat: Etat) => etat.gainsPartie.gt(0);
const etapes = (etat: Etat) => toutesLesCibles(etat).map((cible) => etapeDe(etat, cible));

/** Ce qu'il faut avoir fait pour passer à l'étape suivante. */
const FAITES: readonly ((etat: Etat) => boolean)[] = [
  (etat) => etat.ateliers.some((a) => a.stock.gt(0)) || etat.quai.gt(0) || aVendu(etat),
  (etat) => etat.quai.gt(0) || etat.vente.charge.gt(0) || aVendu(etat),
  aVendu,
  (etat) => etapes(etat).some((e) => e.niveau > 1),
  (etat) => etapes(etat).some(estAutomatique),
];

export const ETAPES_TUTORIEL = FAITES.length;

export const tutorielEnCours = (etat: Etat): boolean => etat.tutoriel < ETAPES_TUTORIEL;

/** Passe toutes les étapes déjà réussies. */
export function avancerTutoriel(etat: Etat): void {
  while (FAITES[etat.tutoriel]?.(etat)) etat.tutoriel++;
}

export function passerTutoriel(etat: Etat): void {
  etat.tutoriel = ETAPES_TUTORIEL;
}
