import { ATELIERS } from '../config/ateliers.ts';
import { TRANSPORT, VENTE } from '../config/navettes.ts';
import { recolterEtiquettes } from './collection.ts';
import { noter } from './defis.ts';
import type { Etape, Etat, Navette, Phase } from './etat.ts';
import { capacite, chargement, crediter, multiplicateurRevenu, productionAtelier } from './formules.ts';
import { avancerMinuteries, effets, estAutomatique } from './managers.ts';
import { Decimal } from './nombres.ts';
import { apresVente } from './regles.ts';

/** Ce qui vient de se passer, pour que l'affichage puisse réagir. */
export type Evenement =
  | { type: 'vente'; montant: Decimal }
  /** Étiquette gagnée pour l'atelier de ce rang, dans la région affichée. */
  | { type: 'etiquette'; atelier: number };

const peutTravailler = (etape: Etape) => estAutomatique(etape) || etape.enMarche;

function avancerAtelier(etat: Etat, index: number, dt: number): void {
  const atelier = etat.ateliers[index]!;
  if (!peutTravailler(atelier)) return;
  const config = ATELIERS[index]!;
  const bonus = effets(etat, index);
  const automatique = estAutomatique(atelier);
  atelier.progression += (dt * bonus.cadence) / config.dureeCycle;
  const fournees = Math.floor(atelier.progression + 1e-9);
  if (fournees === 0) return;
  const faites = automatique ? fournees : 1;
  const parFournee = productionAtelier(config, atelier.niveau, bonus.production).mul(config.dureeCycle);
  atelier.stock = atelier.stock.add(parFournee.mul(faites));
  atelier.progression = automatique ? Math.max(0, atelier.progression - faites) : 0;
  atelier.enMarche = false;
}

function entrer(navette: Navette, phase: Phase, duree: number): void {
  navette.phase = phase;
  navette.reste = duree;
  navette.duree = duree;
}

/** Fait avancer une navette de `dt`, même si plusieurs phases finissent dans le même tick. */
function avancerNavette(navette: Navette, dt: number, demarrer: () => boolean, finir: () => void): void {
  let temps = dt;
  while (temps > 0) {
    if (navette.phase === 'repos' && !(peutTravailler(navette) && demarrer())) return;
    const pas = Math.min(temps, navette.reste);
    navette.reste -= pas;
    temps -= pas;
    if (navette.reste > 1e-9) return;
    finir();
  }
}

function terminerCycle(navette: Navette): void {
  entrer(navette, 'repos', 0);
  navette.enMarche = false;
}

/** Le monte-charge descend étage par étage, ramasse ce qu'il peut, puis remonte tout au quai. */
function avancerTransport(etat: Etat, dt: number): void {
  const { transport } = etat;
  const bonus = effets(etat, 'transport');
  const parEtage = TRANSPORT.distance / (TRANSPORT.vitesse * bonus.vitesse);
  const demarrer = () => {
    if (!etat.ateliers.some((a) => a.stock.gt(0))) return false;
    transport.etage = 1;
    entrer(transport, 'aller', parEtage);
    return true;
  };
  const charger = () => {
    const atelier = etat.ateliers[transport.etage - 1]!;
    const place = Decimal.max(0, capacite(TRANSPORT, transport.niveau, bonus.force).sub(transport.charge));
    const pris = Decimal.min(atelier.stock, place);
    atelier.stock = atelier.stock.sub(pris);
    transport.charge = transport.charge.add(pris);
    entrer(transport, 'chargement', pris.div(chargement(TRANSPORT, transport.niveau, bonus.force)).toNumber());
  };
  const deposer = () => {
    etat.quai = etat.quai.add(transport.charge);
    transport.charge = new Decimal(0);
    terminerCycle(transport);
  };
  const finir = () => {
    if (transport.phase === 'aller') return charger();
    if (transport.phase === 'retour') return deposer();
    if (transport.etage >= etat.ateliers.length) return entrer(transport, 'retour', parEtage * transport.etage);
    transport.etage++;
    entrer(transport, 'aller', parEtage);
  };
  avancerNavette(transport, dt * bonus.cadence, demarrer, finir);
}

/** La camionnette charge au quai, roule jusqu'au marché, vend, puis revient à vide. */
function avancerVente(etat: Etat, dt: number, evenements: Evenement[]): void {
  const { vente } = etat;
  const bonus = effets(etat, 'vente');
  const trajet = VENTE.distance / (VENTE.vitesse * bonus.vitesse);
  const demarrer = () => {
    if (etat.quai.lte(0)) return false;
    vente.charge = Decimal.min(etat.quai, capacite(VENTE, vente.niveau, bonus.force));
    etat.quai = etat.quai.sub(vente.charge);
    entrer(vente, 'chargement', vente.charge.div(chargement(VENTE, vente.niveau, bonus.force)).toNumber());
    return true;
  };
  const vendre = () => {
    const montant = vente.charge.mul(multiplicateurRevenu(etat));
    crediter(etat, montant);
    apresVente(etat);
    noter(etat, 'livraisons');
    evenements.push({ type: 'vente', montant });
    vente.charge = new Decimal(0);
    entrer(vente, 'retour', trajet);
  };
  const finir = () => {
    if (vente.phase === 'chargement') return entrer(vente, 'aller', trajet);
    if (vente.phase === 'retour') return terminerCycle(vente);
    vendre();
  };
  avancerNavette(vente, dt * bonus.cadence, demarrer, finir);
}

/** Fait avancer tout le jeu de `dt` secondes. */
export function tick(etat: Etat, dt: number): Evenement[] {
  const evenements: Evenement[] = [];
  etat.ateliers.forEach((_, i) => avancerAtelier(etat, i, dt));
  avancerTransport(etat, dt);
  avancerVente(etat, dt, evenements);
  avancerMinuteries(etat, dt);
  for (const atelier of recolterEtiquettes(etat)) evenements.push({ type: 'etiquette', atelier });
  etat.tempsJeu += dt;
  return evenements;
}
