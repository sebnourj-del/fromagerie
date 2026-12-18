import type { Etat, Navette } from '../core/etat.ts';

/** Où se trouve tout ce qui bouge. */
export interface Mouvement {
  /** Position du monte-charge en étages (0 = quai). */
  cabine: number;
  /** Place de la camionnette, de 0 (quai) à 1 (marché). */
  camionnette: number;
  /** Avancement de la fournée de chaque atelier, de 0 à 1. */
  fournees: number[];
}

/** Part déjà faite de la phase en cours, de 0 à 1. */
const avance = ({ reste, duree }: Navette): number => (duree > 0 ? 1 - reste / duree : 1);

/** Départ et arrivée en douceur. */
const adoucir = (t: number): number => t * t * (3 - 2 * t);

function positionCabine({ transport }: Etat): number {
  const { phase, etage } = transport;
  if (phase === 'repos') return 0;
  if (phase === 'chargement') return etage;
  return phase === 'aller' ? etage - 1 + avance(transport) : etage * (1 - adoucir(avance(transport)));
}

function positionCamionnette({ vente }: Etat): number {
  if (vente.phase === 'aller') return adoucir(avance(vente));
  return vente.phase === 'retour' ? 1 - adoucir(avance(vente)) : 0;
}

export const relever = (etat: Etat): Mouvement => ({
  cabine: positionCabine(etat),
  camionnette: positionCamionnette(etat),
  fournees: etat.ateliers.map((a) => Math.min(1, a.progression)),
});

const melange = (a: number, b: number, part: number): number => a + (b - a) * part;

/** Une fournée plus petite qu'avant est une nouvelle fournée : la barre finit l'ancienne, puis repart. */
function melangeFournee(a: number, b: number, part: number): number {
  return b >= a ? melange(a, b, part) : melange(a, b + 1, part) % 1;
}

/**
 * Le jeu calcule 10 fois par seconde, l'écran affiche au moins 60 images. On montre donc les mouvements
 * avec un calcul de retard, en glissant de l'avant-dernier au dernier : sans cela, tout avancerait par à-coups.
 */
export class Glissement {
  private avant: Mouvement;
  private apres: Mouvement;

  constructor(etat: Etat) {
    this.avant = this.apres = relever(etat);
  }

  /** À appeler après chaque calcul du jeu. */
  noter(etat: Etat): void {
    this.avant = this.apres;
    this.apres = relever(etat);
  }

  /** `part` : de 0 (avant-dernier calcul) à 1 (dernier calcul). */
  a(part: number): Mouvement {
    const { avant, apres } = this;
    return {
      cabine: melange(avant.cabine, apres.cabine, part),
      camionnette: melange(avant.camionnette, apres.camionnette, part),
      fournees: apres.fournees.map((f, i) => melangeFournee(avant.fournees[i] ?? f, f, part)),
    };
  }
}
