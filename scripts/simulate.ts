/**
 * Joue tout seul avec une stratégie simple : un manager par étape dès que possible,
 * puis améliorer le goulot au meilleur rapport gain / prix. Touche sans arrêt ce qui n'a pas de manager.
 */
import { ATELIERS } from '../src/config/ateliers.ts';
import { REGLES } from '../src/config/regles.ts';
import { acheter, debloquerAtelier, toucher } from '../src/core/actions.ts';
import { etapeDe, nouvelEtat, toutesLesCibles, type Cible, type Etat } from '../src/core/etat.ts';
import { acheterBoost, prendreBoostGratuit } from '../src/core/boosts.ts';
import { coutCumule, debits, productionAtelier } from '../src/core/formules.ts';
import { payerAbsence } from '../src/core/horsLigne.ts';
import { activerCapacite, candidats, coutRecrue, effets, estAutomatique, recruter } from '../src/core/managers.ts';
import { formater } from '../src/core/nombres.ts';
import { recupererObjectif } from '../src/core/objectifs.ts';
import { prochainPalier } from '../src/core/paliers.ts';
import { tick } from '../src/core/tick.ts';

const MINUTES = Number(process.argv[2] ?? 30);
/** Une nouvelle recrue est achetée quand elle coûte moins que ce nombre de secondes de revenu. */
const SECONDES_POUR_RECRUE = 30;

/** Gain de débit par pièce dépensée, en visant un niveau ou le prochain palier. */
function rentabilite(etat: Etat, index: number): number {
  const config = ATELIERS[index]!;
  const { niveau } = etat.ateliers[index]!;
  const actuel = effets(etat, index).production;
  const depart = productionAtelier(config, niveau, actuel);
  const palier = prochainPalier('ateliers', niveau).niveau;
  const jusquA = (cible: number, bonus: number) => productionAtelier(config, cible, bonus).sub(depart)
    .div(coutCumule(config, niveau, cible - niveau)).toNumber();
  return Math.max(jusquA(niveau + 1, palier === niveau + 1 ? actuel * 2 : actuel), jusquA(palier, actuel * 2));
}

/** Choisit le prochain achat ; 'ouvrir' désigne le prochain atelier. */
function choisir(etat: Etat): Cible | 'ouvrir' {
  const { goulot } = debits(etat);
  if (goulot !== 'ateliers') return goulot;
  let choix: Cible | 'ouvrir' = 0;
  let meilleur = 0;
  etat.ateliers.forEach((_, i) => {
    const rapport = rentabilite(etat, i);
    if (rapport > meilleur) [meilleur, choix] = [rapport, i];
  });
  const prochain = ATELIERS[etat.ateliers.length];
  if (prochain && prochain.productionBase / prochain.coutDeblocage > meilleur) choix = 'ouvrir';
  return choix;
}

const minutes = (s: number) => `${(s / 60).toFixed(1)} min`;
const etat = nouvelEtat();
const pas = 1 / REGLES.ticksParSeconde;
let dernierAchat = 0;
let plusLongueAttente = 0;
let lingotsGagnes = 0;

/** Vrai s'il faut encore économiser pour le premier manager d'une étape. */
function gererEquipe(): boolean {
  const { revenu } = debits(etat);
  for (const cible of toutesLesCibles(etat)) {
    const premier = !estAutomatique(etapeDe(etat, cible));
    const choix = candidats(etat, cible).filter((c) => coutRecrue(etat, cible, c.id).lte(revenu.mul(SECONDES_POUR_RECRUE)));
    const id = premier ? candidats(etat, cible)[0]!.id : choix.at(-1)?.id;
    if (!id) continue;
    if (recruter(etat, cible, id)) {
      if (premier) console.log(`Manager « ${typeof cible === 'number' ? `atelier ${cible + 1}` : cible} » à ${minutes(etat.tempsJeu)}`);
      plusLongueAttente = Math.max(plusLongueAttente, etat.tempsJeu - dernierAchat);
      dernierAchat = etat.tempsJeu;
    } else if (premier) return true;
  }
  return false;
}

function agir(): void {
  for (const cible of toutesLesCibles(etat)) {
    toucher(etat, cible);
    activerCapacite(etat, cible);
  }
  for (const place of etat.objectifs.keys()) lingotsGagnes += recupererObjectif(etat, place);
  prendreBoostGratuit(etat);
  if (etat.boost === 0) acheterBoost(etat);
}

function acheterTantQuePossible(): void {
  if (gererEquipe()) return;
  for (;;) {
    const choix = choisir(etat);
    const achete = choix === 'ouvrir' ? debloquerAtelier(etat) : acheter(etat, choix, 1);
    if (!achete) return;
    plusLongueAttente = Math.max(plusLongueAttente, etat.tempsJeu - dernierAchat);
    dernierAchat = etat.tempsJeu;
    if (choix === 'ouvrir') console.log(`Atelier ${etat.ateliers.length} ouvert à ${minutes(etat.tempsJeu)}`);
  }
}

function afficherBilan(): void {
  const d = debits(etat);
  const niveaux = `ateliers ${etat.ateliers.map((a) => a.niveau).join('/')}, transport ${etat.transport.niveau}, vente ${etat.vente.niveau}`;
  console.log(`${minutes(etat.tempsJeu).padStart(9)} : ${formater(d.revenu)}/s, goulot ${d.goulot}, ${niveaux}`);
}

console.log(`Simulation de ${MINUTES} minutes\n`);
for (let t = 1; t <= MINUTES * 60 * REGLES.ticksParSeconde; t++) {
  agir();
  tick(etat, pas);
  acheterTantQuePossible();
  if (t % (300 * REGLES.ticksParSeconde) === 0) afficherBilan();
}
plusLongueAttente = Math.max(plusLongueAttente, etat.tempsJeu - dernierAchat);
console.log(`\nPlus longue attente entre deux achats : ${minutes(plusLongueAttente)}`);
console.log(`Gains de la partie : ${formater(etat.gainsPartie)}`);
console.log(`Objectifs : ${etat.prochainObjectif - etat.objectifs.length} atteints, ${lingotsGagnes} lingots gagnés, ${etat.lingots} restants`);
console.log(`Absence de 10 h ensuite : +${formater(payerAbsence(etat, 36000).gains)} (plafond de 2 h)`);
