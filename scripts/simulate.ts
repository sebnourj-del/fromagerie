/**
 * Joue tout seul pendant dix prestiges avec une stratégie simple : un manager par étape dès que
 * possible, puis améliorer le goulot au meilleur rapport gain / prix, et vendre quand les étoiles doublent.
 * Usage : npm run simulate -- [nombre de prestiges]
 */
import { ATELIERS } from '../src/config/ateliers.ts';
import { AMELIORATIONS } from '../src/config/prestige.ts';
import { acheter, debloquerAtelier, toucher } from '../src/core/actions.ts';
import { acheterBoost, prendreBoostGratuit } from '../src/core/boosts.ts';
import { etapeDe, nouvelEtat, toutesLesCibles, type Cible } from '../src/core/etat.ts';
import { acheterAmelioration, coutAmelioration } from '../src/core/etoiles.ts';
import { coutCumule, debits, productionAtelier } from '../src/core/formules.ts';
import { activerCapacite, candidats, coutRecrue, effets, estAutomatique, recruter } from '../src/core/managers.ts';
import { formater } from '../src/core/nombres.ts';
import { recupererObjectif } from '../src/core/objectifs.ts';
import { prochainPalier } from '../src/core/paliers.ts';
import { etoilesPossibles, vendreFromagerie } from '../src/core/prestige.ts';
import { tick } from '../src/core/tick.ts';

const PRESTIGES = Number(process.argv[2] ?? 10);
/** Le joueur simulé agit deux fois par seconde. */
const PAS = 0.5;
const LIMITE_S = 4 * 3600;
/** Une recrue de plus est achetée quand elle coûte moins que ce nombre de secondes de revenu. */
const SECONDES_POUR_RECRUE = 30;

const etat = nouvelEtat();
let debutPartie = 0;
let dernierAchat = 0;
let plusLongueAttente = 0;
let momentAttente = 0;
let lingotsGagnes = 0;

const tempsPartie = () => etat.tempsJeu - debutPartie;
const minutes = (s: number) => `${(s / 60).toFixed(1)} min`;

/** Gain de débit par pièce dépensée, en visant un niveau ou le prochain palier. */
function rentabilite(index: number): number {
  const config = ATELIERS[index]!;
  const { niveau } = etat.ateliers[index]!;
  const { production, cout } = effets(etat, index);
  const depart = productionAtelier(config, niveau, production);
  const palier = prochainPalier('ateliers', niveau).niveau;
  const jusquA = (cible: number) => productionAtelier(config, cible, production * (cible === palier ? 2 : 1)).sub(depart)
    .div(coutCumule(config, niveau, cible - niveau).div(cout)).toNumber();
  return Math.max(jusquA(niveau + 1), jusquA(palier));
}

/** Choisit le prochain achat ; 'ouvrir' désigne le prochain atelier. */
function choisir(): Cible | 'ouvrir' {
  const { goulot } = debits(etat);
  if (goulot !== 'ateliers') return goulot;
  let choix: Cible | 'ouvrir' = 0;
  let meilleur = 0;
  etat.ateliers.forEach((_, i) => {
    const rapport = rentabilite(i);
    if (rapport > meilleur) [meilleur, choix] = [rapport, i];
  });
  const prochain = ATELIERS[etat.ateliers.length];
  // Un atelier neuf vaut surtout par ses premiers niveaux : on le juge jusqu'au palier 10.
  const coutNeuf = prochain && prochain.coutDeblocage + coutCumule(prochain, 1, 9).toNumber();
  if (prochain && (prochain.productionBase * 20) / coutNeuf! > meilleur) choix = 'ouvrir';
  return choix;
}

function noterAchat(): void {
  const attente = etat.tempsJeu - dernierAchat;
  if (attente > plusLongueAttente) [plusLongueAttente, momentAttente] = [attente, tempsPartie()];
  dernierAchat = etat.tempsJeu;
}

/** Vrai s'il faut encore économiser pour le premier manager d'une étape. */
function gererEquipe(): boolean {
  const { revenu } = debits(etat);
  for (const cible of toutesLesCibles(etat)) {
    const premier = !estAutomatique(etapeDe(etat, cible));
    const choix = candidats(etat, cible).filter((c) => coutRecrue(etat, cible, c.id).lte(revenu.mul(SECONDES_POUR_RECRUE)));
    const id = premier ? candidats(etat, cible)[0]!.id : choix.at(-1)?.id;
    if (id && recruter(etat, cible, id)) noterAchat();
    else if (premier) return true;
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
    const choix = choisir();
    if (!(choix === 'ouvrir' ? debloquerAtelier(etat) : acheter(etat, choix, 1))) return;
    noterAchat();
    if (choix === 'ouvrir' && etat.prestiges === 0) {
      console.log(`  Atelier ${String(etat.ateliers.length).padStart(2)} ouvert à ${minutes(tempsPartie()).padStart(8)}  (${formater(debits(etat).revenu)}/s)`);
    }
  }
}

/** Achète l'amélioration la moins chère tant qu'il reste des étoiles. */
function depenserEtoiles(): void {
  for (;;) {
    const prix = AMELIORATIONS.map((a) => ({ id: a.id, cout: coutAmelioration(etat, a.id) ?? Infinity }));
    const choix = prix.sort((a, b) => a.cout - b.cout)[0]!;
    if (!acheterAmelioration(etat, choix.id)) return;
  }
}

function jouerUnePartie(): boolean {
  debutPartie = dernierAchat = etat.tempsJeu;
  plusLongueAttente = momentAttente = 0;
  while (tempsPartie() < LIMITE_S) {
    agir();
    tick(etat, PAS);
    acheterTantQuePossible();
    const possibles = etoilesPossibles(etat.gainsPartie);
    if (possibles.gt(0) && possibles.gte(etat.etoiles)) return true;
  }
  return false;
}

console.log('Première partie');
for (let n = 1; n <= PRESTIGES; n++) {
  const fini = jouerUnePartie();
  const bilan = `${minutes(tempsPartie()).padStart(9)}, ${String(etat.ateliers.length).padStart(2)} ateliers, gains ${formater(etat.gainsPartie).padStart(8)}, `
    + `attente max ${minutes(plusLongueAttente)} (vers ${minutes(momentAttente)})`;
  const niveaux = `niveaux ${etat.ateliers.map((a) => a.niveau).join('/')} T${etat.transport.niveau} V${etat.vente.niveau}`;
  if (!fini) {
    console.log(`\nArrêt : pas de prestige ${n} après ${minutes(LIMITE_S)}. ${bilan}\n${niveaux}`);
    break;
  }
  const gagnees = vendreFromagerie(etat);
  console.log(`${n === 1 ? `  ${niveaux}\n\n` : ''}Prestige ${String(n).padStart(2)} : ${bilan}, +${formater(gagnees)} étoiles (total ${formater(etat.etoiles)})`);
  depenserEtoiles();
}
console.log(`\nTemps de jeu total : ${(etat.tempsJeu / 3600).toFixed(1)} h, ${lingotsGagnes} lingots gagnés`);
console.log(`Améliorations : ${AMELIORATIONS.map((a) => `${a.nom} ${etat.ameliorations[a.id]}`).join(', ')}`);
