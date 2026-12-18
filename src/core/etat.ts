import { ATELIERS } from '../config/ateliers.ts';
import { REGLES } from '../config/regles.ts';
import { Decimal } from './nombres.ts';

export const VERSION = 1;

/** Ce que toutes les étapes ont en commun. */
export interface Etape {
  niveau: number;
  /** Vrai : l'étape recommence seule. Faux : il faut la toucher à chaque cycle. */
  automatique: boolean;
  /** Vrai pendant un cycle lancé à la main. */
  enMarche: boolean;
}

export interface Atelier extends Etape {
  stock: Decimal;
  /** Avancement de la fournée, de 0 à 1. */
  progression: number;
}

export type Phase = 'repos' | 'aller' | 'chargement' | 'retour';

export interface Navette extends Etape {
  phase: Phase;
  /** Secondes restantes dans la phase, et sa durée totale. */
  reste: number;
  duree: number;
  charge: Decimal;
}

export interface Transport extends Navette {
  /** Étage visé ou en cours de chargement (1 = premier atelier). */
  etage: number;
}

/** Tout l'état du jeu : un seul objet, qui se convertit directement en JSON. */
export interface Etat {
  version: number;
  pieces: Decimal;
  gainsPartie: Decimal;
  ateliers: Atelier[];
  transport: Transport;
  quai: Decimal;
  vente: Navette;
  tempsJeu: number;
}

function nouvelleNavette(): Navette {
  return {
    niveau: 1, automatique: REGLES.automatiqueAuDepart, enMarche: false,
    phase: 'repos', reste: 0, duree: 0, charge: new Decimal(0),
  };
}

export function nouvelAtelier(): Atelier {
  return {
    niveau: 1, automatique: REGLES.automatiqueAuDepart, enMarche: false,
    stock: new Decimal(0), progression: 0,
  };
}

export function nouvelEtat(): Etat {
  return {
    version: VERSION,
    pieces: new Decimal(REGLES.piecesDepart),
    gainsPartie: new Decimal(0),
    ateliers: ATELIERS.filter((a) => a.coutDeblocage === 0).map(nouvelAtelier),
    transport: { ...nouvelleNavette(), etage: 1 },
    quai: new Decimal(0),
    vente: nouvelleNavette(),
    tempsJeu: 0,
  };
}
