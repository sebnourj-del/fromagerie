import { REGLES } from './config/regles.ts';
import { nouvelEtat, type Etat } from './core/etat.ts';
import { tick } from './core/tick.ts';
import { App } from './ui/app.ts';
import { creerReglages } from './ui/reglages.ts';
import { charger, sauver } from './ui/stockage.ts';

const PAS = 1 / REGLES.ticksParSeconde;

const { etat: ancien, probleme } = charger();
let etat: Etat = ancien ?? nouvelEtat();
let stockageSignale = probleme !== null;

function sauvegarder(): void {
  if (sauver(etat) || stockageSignale) return;
  stockageSignale = true;
  app.annoncer('Impossible de sauvegarder : copie ta partie dans les réglages.');
}

function remplacerEtat(nouveau: Etat): void {
  etat = nouveau;
  sauvegarder();
  app.reconstruire();
}

const ouvrirReglages = creerReglages({
  lireEtat: () => etat,
  remplacerEtat,
  nouvellePartie: () => remplacerEtat(nouvelEtat()),
  annoncer: (message) => app.annoncer(message),
});
const app = new App(document.querySelector<HTMLElement>('#app')!, {
  lireEtat: () => etat,
  sauver: sauvegarder,
  ouvrirReglages,
});
if (probleme) app.annoncer(probleme);

let precedent = performance.now();
let retard = 0;

/** Logique à pas fixe, affichage à chaque image. */
function boucle(maintenant: number): void {
  const ecoule = Math.max(0, (maintenant - precedent) / 1000);
  precedent = maintenant;
  retard = Math.min(retard + ecoule, REGLES.rattrapageMaxS);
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
