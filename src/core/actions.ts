import { ATELIERS } from '../config/ateliers.ts';
import { noter } from './defis.ts';
import { etapeDe, nouvelAtelier, type Cible, type Etape, type Etat } from './etat.ts';
import { coutCumule, niveauxAchetables, type Prix } from './formules.ts';
import { configDe, effets, estAutomatique, placerEquipeDeDepart } from './managers.ts';
import { Decimal } from './nombres.ts';

export type ModeAchat = 1 | 10 | 100 | 'max';

export interface Offre {
  quantite: number;
  cout: Decimal;
  possible: boolean;
}

function etapeEtPrix(etat: Etat, cible: Cible): { etape: Etape; prix: Prix } {
  const etape = etapeDe(etat, cible);
  const config = configDe(cible);
  return { etape, prix: { coutBase: config.coutBase / effets(etat, cible).cout, facteurCout: config.facteurCout } };
}

/** Ce que propose le bouton d'achat. En MAX sans argent, on montre le prix d'un niveau. */
export function offre(etat: Etat, cible: Cible, mode: ModeAchat): Offre {
  const { etape, prix } = etapeEtPrix(etat, cible);
  const quantite = mode === 'max' ? Math.max(1, niveauxAchetables(prix, etape.niveau, etat.pieces)) : mode;
  const cout = coutCumule(prix, etape.niveau, quantite);
  return { quantite, cout, possible: cout.lte(etat.pieces) };
}

function payer(etat: Etat, cout: Decimal): void {
  etat.pieces = Decimal.max(0, etat.pieces.sub(cout));
}

export function acheter(etat: Etat, cible: Cible, mode: ModeAchat): boolean {
  const { quantite, cout, possible } = offre(etat, cible, mode);
  if (!possible) return false;
  payer(etat, cout);
  etapeEtPrix(etat, cible).etape.niveau += quantite;
  noter(etat, 'niveaux', quantite);
  return true;
}

/** Prix du prochain atelier, ou null s'ils sont tous ouverts. */
export function coutProchainAtelier(etat: Etat): Decimal | null {
  const config = ATELIERS[etat.ateliers.length];
  return config ? new Decimal(config.coutDeblocage) : null;
}

export function debloquerAtelier(etat: Etat): boolean {
  const cout = coutProchainAtelier(etat);
  if (!cout || cout.gt(etat.pieces)) return false;
  payer(etat, cout);
  etat.ateliers.push(nouvelAtelier());
  placerEquipeDeDepart(etat);
  return true;
}

/** Lance un cycle à la main. Sans effet si l'étape tourne déjà toute seule. */
export function toucher(etat: Etat, cible: Cible): void {
  const etape = etapeDe(etat, cible);
  if (!estAutomatique(etape)) etape.enMarche = true;
}
