import '@fontsource-variable/fredoka';
import { HORS_LIGNE, REGLES } from './config/regles.ts';
import { nouvelEtat, type Etat } from './core/etat.ts';
import { payerAbsence, tempsEcoule } from './core/horsLigne.ts';
import { formater } from './core/nombres.ts';
import { oublierAbsences } from './core/regions.ts';
import { tick } from './core/tick.ts';
import { App } from './ui/app.ts';
import { preparerInstallation } from './ui/installation.ts';
import { creerReglages } from './ui/reglages.ts';
import { creerRetour } from './ui/retour.ts';
import { ressentir } from './ui/sensations.ts';
import { charger, sauver } from './ui/stockage.ts';

const PAS = 1 / REGLES.ticksParSeconde;

const { etat: ancien, probleme } = charger();
let etat: Etat = ancien ?? nouvelEtat(Date.now());
let stockageSignale = probleme !== null;

function sauvegarder(): void {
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

preparerInstallation();
document.addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.closest('button:not(.achat, .poste, .region)')) ressentir('clic');
});

let retard = 0;

/**
 * Logique à pas fixe, affichage à chaque image. `derniereVisite` n'avance qu'ici :
 * une sauvegarde faite en arrière-plan ne fait donc pas perdre le temps d'absence.
 */
function boucle(): void {
  const maintenant = Date.now();
  const ecoule = tempsEcoule(etat, maintenant);
  etat.derniereVisite = maintenant;
  if (ecoule > REGLES.rattrapageMaxS) revenirDAbsence(ecoule);
  else retard += ecoule;
  let avance = false;
  while (retard >= PAS) {
    app.recevoir(tick(etat, PAS));
    retard -= PAS;
    avance = true;
  }
  if (avance) app.actualiser();
  app.dessiner(Math.min(ecoule, 0.1));
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);

setInterval(sauvegarder, REGLES.sauvegardeToutesLesS * 1000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') sauvegarder();
});
window.addEventListener('pagehide', sauvegarder);
