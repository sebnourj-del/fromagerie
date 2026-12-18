import { ATELIERS } from '../config/ateliers.ts';
import { TRANSPORT, VENTE } from '../config/navettes.ts';
import { nouvelAtelier, type Etape, type Etat } from './etat.ts';
import { coutCumule, niveauxAchetables, type Prix } from './formules.ts';
import { Decimal } from './nombres.ts';

export type ModeAchat = 1 | 10 | 100 | 'max';
/** Une étape à améliorer : le monte-charge, la camionnette, ou l'index d'un atelier. */
export type Cible = 'transport' | 'vente' | number;

export interface Offre {
  quantite: number;
  cout: Decimal;
  possible: boolean;
}

function etapeEtPrix(etat: Etat, cible: Cible): { etape: Etape; prix: Prix } {
  if (cible === 'transport') return { etape: etat.transport, prix: TRANSPORT };
  if (cible === 'vente') return { etape: etat.vente, prix: VENTE };
  const etape = etat.ateliers[cible];
  if (!etape) throw new Error(`Atelier ${cible} fermé`);
  return { etape, prix: ATELIERS[cible]! };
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
  return true;
}

/** Lance un cycle à la main. Sans effet si l'étape tourne déjà toute seule. */
export function toucher(etat: Etat, cible: Cible): void {
  const { etape } = etapeEtPrix(etat, cible);
  if (!etape.automatique) etape.enMarche = true;
}
