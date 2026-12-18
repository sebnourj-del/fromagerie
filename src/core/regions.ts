import { REGIONS, type IdRegion } from '../config/regions.ts';
import { diviseurRegions } from './cave.ts';
import { noter } from './defis.ts';
import type { Etat, Partie } from './etat.ts';
import { configRegion, etoilesTotales, plafondHorsLigneS } from './etoiles.ts';
import { crediter, debits } from './formules.ts';
import { avancerCapacites, placerEquipeDeDepart } from './managers.ts';
import { Decimal } from './nombres.ts';
import { partieDeDepart } from './prestige.ts';
import { calmerRegion } from './regles.ts';

/** La carte apparaît après la première vente. */
export const carteOuverte = (etat: Etat): boolean => etat.prestiges > 0;

/** Étoiles à gagner en tout pour s'y installer, renommée comprise. */
export const etoilesRequises = (etat: Etat, id: IdRegion): number =>
  Math.ceil(configRegion(id).etoilesRequises / diviseurRegions(etat));

/** Une région où l'on est déjà installé reste ouverte, même si un équilibrage relève son prix. */
export const regionOuverte = (etat: Etat, id: IdRegion): boolean =>
  id === etat.region || etat.ailleurs[id] !== undefined || etoilesTotales(etat).gte(etoilesRequises(etat, id));

/** Régions où une fromagerie est installée, celle affichée comprise. */
export const regionsInstallees = (etat: Etat): number => 1 + Object.keys(etat.ailleurs).length;

export interface Attente {
  /** Revenu par seconde des étapes qui ont un manager, sans boost ni capacité. */
  revenu: Decimal;
  gains: Decimal;
  secondes: number;
  /** Vrai quand le plafond hors ligne est atteint : la région ne gagne plus rien. */
  pleine: boolean;
}

/** Ce qu'une région quittée a gagné depuis, avec la même formule que le jeu fermé. */
export function attenteDe(etat: Etat, id: IdRegion, maintenant: number): Attente | null {
  const partie = etat.ailleurs[id];
  if (!partie) return null;
  const { revenu } = debits({ ...etat, ...partie, region: id }, { seulementAuto: true, capacites: false, boost: false });
  const secondes = partie.depuis > 0 ? Math.max(0, (maintenant - partie.depuis) / 1000) : 0;
  const plafond = plafondHorsLigneS(etat);
  return { revenu, gains: revenu.mul(Math.min(secondes, plafond)), secondes, pleine: secondes >= plafond };
}

/** Copie de la fromagerie affichée, sans le reste de l'état. */
function partieAffichee({ pieces, gainsPartie, ateliers, transport, quai, vente, etoiles }: Etat): Partie {
  return { pieces, gainsPartie, ateliers, transport, quai, vente, etoiles };
}

/** Change de région et encaisse ce qu'elle a gagné. Renvoie ces gains, ou null si le voyage est impossible. */
export function voyager(etat: Etat, id: IdRegion, maintenant: number): Decimal | null {
  if (id === etat.region || !regionOuverte(etat, id)) return null;
  const attente = attenteDe(etat, id, maintenant);
  const { depuis: _, ...destination } = etat.ailleurs[id] ?? { depuis: 0, ...partieDeDepart(etat, new Decimal(0)) };
  etat.ailleurs[etat.region] = { ...partieAffichee(etat), depuis: maintenant };
  delete etat.ailleurs[id];
  Object.assign(etat, destination);
  etat.region = id;
  noter(etat, 'voyages');
  calmerRegion(etat);
  if (!attente) {
    placerEquipeDeDepart(etat);
    return new Decimal(0);
  }
  avancerCapacites(etat, attente.secondes);
  crediter(etat, attente.gains);
  return attente.gains;
}

/** Après un import : aucune région ne rapporte d'absence. */
export function oublierAbsences(etat: Etat, maintenant: number): void {
  etat.derniereVisite = maintenant;
  for (const { id } of REGIONS) {
    const partie = etat.ailleurs[id];
    if (partie) partie.depuis = maintenant;
  }
}
