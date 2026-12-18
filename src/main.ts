import { HORS_LIGNE, REGLES } from './config/regles.ts';
import { renouvelerDefis } from './core/defis.ts';
import { nouvelEtat, type Etat } from './core/etat.ts';
import { payerAbsence, tempsEcoule } from './core/horsLigne.ts';
import { formater } from './core/nombres.ts';
import { oublierAbsences } from './core/regions.ts';
import { tick } from './core/tick.ts';
import { montrerOuvertAilleurs } from './ui/ailleurs.ts';
import { App } from './ui/app.ts';
import { jourLocal } from './ui/defis.ts';
import { preparerInstallation } from './ui/installation.ts';
import { creerReglages } from './ui/reglages.ts';
import { creerRetour } from './ui/retour.ts';
import { ressentir } from './ui/sensations.ts';
import { charger, CLE_SEANCE, ouvertAilleurs, prendreLaMain, sauver } from './ui/stockage.ts';

const PAS = 1 / REGLES.ticksParSeconde;
/** Un écran 120 Hz n'affiche qu'une image sur deux : l'œil n'y perd rien, la batterie y gagne. */
const ECART_MIN_IMAGES_MS = 10;

prendreLaMain();
let enPause = false;

const { etat: ancien, probleme } = charger();
let etat: Etat = ancien ?? nouvelEtat(Date.now());
let stockageSignale = probleme !== null;

/** Le jeu vient d'être ouvert dans une autre fenêtre : celle-ci s'arrête sans rien écraser. */
function cederLaMain(): boolean {
  if (!enPause && ouvertAilleurs()) {
    enPause = true;
    montrerOuvertAilleurs();
  }
  return enPause;
}

function sauvegarder(): void {
  if (cederLaMain()) return;
  if (sauver(etat) || stockageSignale) return;
  stockageSignale = true;
  app.annoncer('Impossible de sauvegarder : copie ta partie dans les réglages.');
}

function remplacerEtat(nouveau: Etat): void {
  etat = nouveau;
  oublierAbsences(etat, Date.now());
  sauvegarder();
  app.reconstruire();
}

const ouvrirReglages = creerReglages({
  lireEtat: () => etat,
  remplacerEtat,
  nouvellePartie: () => remplacerEtat(nouvelEtat(Date.now())),
  annoncer: (message) => app.annoncer(message),
});
const app = new App(document.querySelector<HTMLElement>('#app')!, {
  lireEtat: () => etat,
  sauver: sauvegarder,
  ouvrirReglages,
});
const montrerRetour = creerRetour(() => etat, () => {
  sauvegarder();
  app.actualiser();
});
if (probleme) app.annoncer(probleme);

/** Trop long pour être rejoué : jeu fermé, onglet caché ou téléphone en veille. */
function revenirDAbsence(secondes: number): void {
  const retour = payerAbsence(etat, secondes);
  sauvegarder();
  app.actualiser();
  if (retour.gains.lte(0)) return;
  if (secondes >= HORS_LIGNE.fenetreMinS) montrerRetour(retour);
  else app.annoncer(`Pendant ton absence : +${formater(retour.gains)} pièces`);
}

/** À minuit, ou au retour du joueur : les défis changent, et ceux qu'il a oublié de récupérer sont versés. */
function verifierJour(maintenant: number): void {
  const oublies = renouvelerDefis(etat, jourLocal(maintenant));
  if (oublies > 0) app.annoncer(`Défis d’hier : +${oublies} lingots`);
}

preparerInstallation();
document.addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.closest('button:not(.achat, .poste, .region, .regle)')) ressentir('clic');
});

let retard = 0;
let derniereImage = 0;

/**
 * Logique à pas fixe, affichage à chaque image. `derniereVisite` n'avance qu'ici :
 * une sauvegarde faite en arrière-plan ne fait donc pas perdre le temps d'absence.
 */
function boucle(instant: number): void {
  if (enPause) return;
  const maintenant = Date.now();
  const ecoule = tempsEcoule(etat, maintenant);
  etat.derniereVisite = maintenant;
  if (ecoule > REGLES.rattrapageMaxS) revenirDAbsence(ecoule);
  else retard += ecoule;
  verifierJour(maintenant);
  let avance = false;
  while (retard >= PAS) {
    app.recevoir(tick(etat, PAS));
    retard -= PAS;
    avance = true;
  }
  if (avance) app.rafraichir();
  if (instant - derniereImage >= ECART_MIN_IMAGES_MS) {
    app.dessiner(Math.min((instant - derniereImage) / 1000, 0.1), retard / PAS);
    derniereImage = instant;
  }
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);

setInterval(sauvegarder, REGLES.sauvegardeToutesLesS * 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') sauvegarder();
  else cederLaMain();
});
window.addEventListener('pagehide', sauvegarder);
window.addEventListener('storage', (e) => { if (e.key === CLE_SEANCE) cederLaMain(); });
