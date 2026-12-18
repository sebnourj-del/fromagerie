import { ATELIERS } from '../config/ateliers.ts';
import { CAVE, type IdCave } from '../config/affinage.ts';
import type { TypeDefi } from '../config/defis.ts';
import { OBJECTIFS_ACTIFS } from '../config/objectifs.ts';
import { AMELIORATIONS, type IdAmelioration } from '../config/prestige.ts';
import { REGIONS, type IdRegion } from '../config/regions.ts';
import { REGLES } from '../config/regles.ts';
import { Decimal } from './nombres.ts';

export const VERSION = 9;

/** Un manager recruté dans une étape. Les doubles augmentent son niveau. */
export interface Recrue {
  id: string;
  niveau: number;
  /** Secondes restantes de capacité active, puis avant de pouvoir la relancer. */
  effet: number;
  recharge: number;
}

/** Ce que toutes les étapes ont en commun. */
export interface Etape {
  niveau: number;
  /** Vrai pendant un cycle lancé à la main. */
  enMarche: boolean;
  recrues: Recrue[];
  /** Manager en poste. Sans lui, il faut toucher l'étape à chaque cycle. */
  enPoste: string | null;
  recrutements: number;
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

/** Ce qui appartient à une région : sa fromagerie et les étoiles qu'elle a rapportées. */
export interface Partie {
  pieces: Decimal;
  gainsPartie: Decimal;
  ateliers: Atelier[];
  transport: Transport;
  quai: Decimal;
  vente: Navette;
  /** Étoiles gagnées ici depuis toujours : elles fixent le bonus de la région. */
  etoiles: Decimal;
}

/** Une région quittée, qui continue de produire sans être affichée. */
export interface PartieAilleurs extends Partie {
  /** Instant du départ, en millisecondes (0 = inconnu). */
  depuis: number;
}

/** Un défi du jour. Sa place dans la liste fixe sa difficulté. */
export interface Defi {
  type: TypeDefi;
  fait: number;
  recupere: boolean;
}

/** Tout l'état du jeu : un seul objet, qui se convertit directement en JSON. La région affichée est à plat. */
export interface Etat extends Partie {
  version: number;
  region: IdRegion;
  ailleurs: Partial<Record<IdRegion, PartieAilleurs>>;
  tempsJeu: number;
  /** Dernier instant calculé, en millisecondes (0 = inconnu). */
  derniereVisite: number;
  /** Secondes avant le prochain « Doubler » gratuit. */
  rechargeDoubler: number;
  lingots: number;
  /** Secondes restantes du boost de revenus, et avant le prochain boost gratuit. */
  boost: number;
  rechargeBoost: number;
  capacitesLancees: number;
  /** Numéros des objectifs affichés, puis du prochain à distribuer. */
  objectifs: number[];
  prochainObjectif: number;
  /** Recrutements depuis toujours, prestiges compris. */
  recrutementsTotal: number;
  /** Étoiles déjà dépensées, toutes régions comprises. */
  etoilesDepensees: Decimal;
  prestiges: number;
  /** Étape du tutoriel en cours ; égale au nombre d'étapes une fois fini ou passé. */
  tutoriel: number;
  ameliorations: Record<IdAmelioration, number>;
  /** Ventes d'affilée en Montagne : la taille de la boule de neige. */
  neige: number;
  /** Volcan : secondes restantes de l'éruption, et avant la prochaine. */
  eruption: number;
  rechargeEruption: number;
  /** Second prestige : meules gagnées depuis toujours, déjà dépensées, et niveaux de la cave. */
  affinages: number;
  meules: Decimal;
  meulesDepensees: Decimal;
  cave: Record<IdCave, number>;
  /** Numéros des fromages déjà réussis dans chaque région, en ordre croissant. Jamais effacés. */
  collection: Record<IdRegion, number[]>;
  /** Défis du jour (numéro du jour local, 0 = pas encore tirés) et tampons de la carte de fidélité. */
  defis: { jour: number; liste: Defi[]; tampons: number };
}

/** Une étape : le monte-charge, la camionnette, ou l'index d'un atelier. */
export type Cible = 'transport' | 'vente' | number;

export function etapeDe(etat: Etat, cible: Cible): Etape {
  const etape = typeof cible === 'number' ? etat.ateliers[cible] : etat[cible];
  if (!etape) throw new Error(`Atelier ${cible} fermé`);
  return etape;
}

export const toutesLesCibles = (etat: Etat): Cible[] => ['transport', 'vente', ...etat.ateliers.keys()];

const nouvelleEtape = (): Etape => ({ niveau: 1, enMarche: false, recrues: [], enPoste: null, recrutements: 0 });

const nouvelleNavette = (): Navette =>
  ({ ...nouvelleEtape(), phase: 'repos', reste: 0, duree: 0, charge: new Decimal(0) });

export const nouvelAtelier = (): Atelier => ({ ...nouvelleEtape(), stock: new Decimal(0), progression: 0 });

/** Tout ce que J3 a ajouté, aussi utilisé pour compléter les anciennes sauvegardes. */
export const nouveauxBonus = () => ({
  lingots: 0, boost: 0, rechargeBoost: 0, capacitesLancees: 0,
  objectifs: Array.from({ length: OBJECTIFS_ACTIFS }, (_, i) => i),
  prochainObjectif: OBJECTIFS_ACTIFS,
});

/** Tout ce que J4 a ajouté. */
export const nouveauPrestige = () => ({
  recrutementsTotal: 0, etoiles: new Decimal(0), etoilesDepensees: new Decimal(0), prestiges: 0, tutoriel: 0,
  ameliorations: Object.fromEntries(AMELIORATIONS.map((a) => [a.id, 0])) as Record<IdAmelioration, number>,
});

/** Compteurs des règles de région. */
export const nouvellesRegles = () => ({ neige: 0, eruption: 0, rechargeEruption: 0 });

/** Le second prestige, jamais remis à zéro. */
export const nouvelAffinage = () => ({
  affinages: 0, meules: new Decimal(0), meulesDepensees: new Decimal(0),
  cave: Object.fromEntries(CAVE.map((c) => [c.id, 0])) as Record<IdCave, number>,
});

/** La collection et les défis du jour, jamais remis à zéro. */
export const nouvelleCollection = () => ({
  collection: Object.fromEntries(REGIONS.map((r) => [r.id, []])) as unknown as Record<IdRegion, number[]>,
  defis: { jour: 0, liste: [] as Defi[], tampons: 0 },
});

/** Une fromagerie toute neuve. */
export const nouvellePartie = (): Partie => ({
  pieces: new Decimal(REGLES.piecesDepart),
  gainsPartie: new Decimal(0),
  ateliers: ATELIERS.filter((a) => a.coutDeblocage === 0).map(nouvelAtelier),
  transport: { ...nouvelleNavette(), etage: 1 },
  quai: new Decimal(0),
  vente: nouvelleNavette(),
  etoiles: new Decimal(0),
});

/** `maintenant` : heure en millisecondes, fournie par l'appelant pour garder ce code sans horloge. */
export function nouvelEtat(maintenant = 0): Etat {
  return {
    version: VERSION,
    region: 'vallon',
    ailleurs: {},
    ...nouvellePartie(),
    tempsJeu: 0,
    derniereVisite: maintenant,
    rechargeDoubler: 0,
    ...nouveauxBonus(),
    ...nouveauPrestige(),
    ...nouvellesRegles(),
    ...nouvelAffinage(),
    ...nouvelleCollection(),
  };
}
