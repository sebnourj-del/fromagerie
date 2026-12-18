import { ATELIERS } from '../config/ateliers.ts';
import { OBJECTIFS, objectifSansFin, type Objectif } from '../config/objectifs.ts';
import { etapeDe, toutesLesCibles, type Etat } from './etat.ts';

export function objectif(numero: number): Objectif {
  return OBJECTIFS[numero] ?? objectifSansFin(numero - OBJECTIFS.length, ATELIERS.length);
}

/** Où en est le joueur, dans la même unité que `valeur`. */
export function progres(etat: Etat, but: Objectif): number {
  switch (but.type) {
    case 'niveau':
      if (typeof but.cible === 'number') return etat.ateliers[but.cible]?.niveau ?? 0;
      return etat[but.cible].niveau;
    case 'ateliers': return etat.ateliers.length;
    case 'gains': return Math.min(but.valeur, etat.gainsPartie.toNumber());
    case 'recrutements':
      return toutesLesCibles(etat).reduce<number>((total, cible) => total + etapeDe(etat, cible).recrutements, 0);
    case 'capacites': return etat.capacitesLancees;
  }
}

export const estAtteint = (etat: Etat, numero: number): boolean =>
  progres(etat, objectif(numero)) >= objectif(numero).valeur;

/** Verse la récompense de l'objectif à cette place, puis le remplace par le suivant. */
export function recupererObjectif(etat: Etat, place: number): number {
  const numero = etat.objectifs[place];
  if (numero === undefined || !estAtteint(etat, numero)) return 0;
  const { lingots } = objectif(numero);
  etat.lingots += lingots;
  etat.objectifs[place] = etat.prochainObjectif++;
  return lingots;
}
