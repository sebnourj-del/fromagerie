import { nouvelEtat, type Etape, type Etat } from '../src/core/etat.ts';

/** Met un manager en poste. Le rare ne change que les coûts : les débits restent ceux de base. */
export function poster<T extends Etape>(etape: T, id: string, niveau = 1): T {
  etape.recrues.push({ id, niveau, effet: 0, recharge: 0 });
  etape.enPoste = id;
  return etape;
}

export function etatAutomatique(): Etat {
  const etat = nouvelEtat();
  etat.ateliers.forEach((a) => poster(a, 'presure'));
  poster(etat.transport, 'treuil');
  poster(etat.vente, 'klaxon');
  return etat;
}
