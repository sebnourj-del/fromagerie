/**
 * Joue tout seul pendant dix prestiges au Vallon, puis quelques-uns dans chaque région, avec une stratégie simple : un manager par étape dès que
 * possible, puis améliorer le goulot au meilleur rapport gain / prix, et vendre quand les étoiles doublent.
 * Usage : npm run simulate -- [nombre de prestiges]
 *         npm run simulate -- campagne [heures] : une partie complète, de région en région et d'affinage en affinage.
 *         npm run simulate -- tranquille [heures] : la même, par un joueur moyen qui garde ses lingots et ses premiers managers.
 */
import { CAVE } from '../src/config/affinage.ts';
import { ATELIERS } from '../src/config/ateliers.ts';
import { AMELIORATIONS } from '../src/config/prestige.ts';
import { REGIONS, type ConfigRegion } from '../src/config/regions.ts';
import { acheter, coutProchainAtelier, debloquerAtelier, offre, toucher } from '../src/core/actions.ts';
import { affiner, meulesPossibles, seuilAffinage } from '../src/core/affinage.ts';
import { acheterBoost, prendreBoostGratuit } from '../src/core/boosts.ts';
import { ETIQUETTES_MAX, fromagesComplets, nombreEtiquettes } from '../src/core/collection.ts';
import { PLACES, recupererDefi, renouvelerDefis } from '../src/core/defis.ts';
import { acheterCave, coutCave } from '../src/core/cave.ts';
import { etapeDe, nouvelEtat, toutesLesCibles, type Cible } from '../src/core/etat.ts';
import { acheterAmelioration, coutAmelioration, etoilesTotales } from '../src/core/etoiles.ts';
import { coutCumule, debits, productionAtelier } from '../src/core/formules.ts';
import { activerCapacite, candidats, coutRecrue, effets, estAutomatique, recruter } from '../src/core/managers.ts';
import { Decimal, formater } from '../src/core/nombres.ts';
import { recupererObjectif } from '../src/core/objectifs.ts';
import { prochainPalier } from '../src/core/paliers.ts';
import { etoilesPossibles, vendreFromagerie } from '../src/core/prestige.ts';
import { etoilesRequises, regionOuverte, voyager } from '../src/core/regions.ts';
import { declencherEruption } from '../src/core/regles.ts';
import { tick } from '../src/core/tick.ts';

const TRANQUILLE = process.argv[2] === 'tranquille';
const CAMPAGNE = TRANQUILLE || process.argv[2] === 'campagne';
const PRESTIGES = CAMPAGNE ? 0 : Number(process.argv[2] ?? 10);
const HEURES = Number(process.argv[3] ?? 100);
/** Le joueur simulé agit deux fois par seconde. */
const PAS = 0.5;
const PRESTIGES_PAR_REGION = 5;
const LIMITE_S = 4 * 3600;
/** Une journée de défis passe toutes les deux heures de jeu. */
const JEU_PAR_JOUR_S = 2 * 3600;
/** Une recrue de plus est achetée quand elle coûte moins que ce nombre de secondes de revenu. */
const SECONDES_POUR_RECRUE = 30;
/** Le joueur tranquille économise pour l'atelier suivant quand il est à moins de ce temps. */
const PATIENCE_S = 90;

let etat = nouvelEtat();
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

/** Le joueur tranquille achète ce qu'il voit : le prochain atelier s'il est proche, sinon le dernier ouvert qu'il peut payer. */
function choisirSimplement(): Cible | 'ouvrir' {
  const { goulot, revenu } = debits(etat);
  const prochain = coutProchainAtelier(etat);
  if (prochain?.sub(etat.pieces).lte(revenu.mul(PATIENCE_S))) return 'ouvrir';
  if (goulot !== 'ateliers') return goulot;
  for (let i = etat.ateliers.length - 1; i > 0; i--) if (offre(etat, i, 1).possible) return i;
  return 0;
}

/** Choisit le prochain achat ; 'ouvrir' désigne le prochain atelier. */
function choisir(): Cible | 'ouvrir' {
  if (TRANQUILLE) return choisirSimplement();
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
    const choix = candidats(etat, cible).filter((c) => coutRecrue(etat, cible, c.id).lte(revenu.mul(SECONDES_POUR_RECRUE)) && !TRANQUILLE);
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
  lingotsGagnes += renouvelerDefis(etat, 1 + Math.floor(etat.tempsJeu / JEU_PAR_JOUR_S));
  for (let place = 0; place < PLACES; place++) lingotsGagnes += recupererDefi(etat, place)?.lingots ?? 0;
  declencherEruption(etat);
  prendreBoostGratuit(etat);
  if (etat.boost === 0 && !TRANQUILLE) acheterBoost(etat);
}

function acheterTantQuePossible(): void {
  if (gererEquipe()) return;
  for (;;) {
    const choix = choisir();
    if (!(choix === 'ouvrir' ? debloquerAtelier(etat) : acheter(etat, choix, 1))) return;
    noterAchat();
    if (choix === 'ouvrir' && CAMPAGNE) noterRecord();
    if (choix === 'ouvrir') noterNouveaute(`atelier ${etat.ateliers.length}`);
    if (choix === 'ouvrir' && etat.prestiges === 0 && !CAMPAGNE) {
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
    const possibles = etoilesPossibles(etat);
    if (possibles.gt(0) && possibles.gte(etat.etoiles)) return true;
  }
  return false;
}

/** Joue `nombre` prestiges dans la région en cours et les affiche. */
function jouerPrestiges(nombre: number): void {
  for (let n = 1; n <= nombre; n++) {
    const fini = jouerUnePartie();
    const bilan = `${minutes(tempsPartie()).padStart(9)}, ${String(etat.ateliers.length).padStart(2)} ateliers, gains ${formater(etat.gainsPartie).padStart(8)}, `
      + `attente max ${minutes(plusLongueAttente)} (vers ${minutes(momentAttente)})`;
    if (!fini) {
      console.log(`Arrêt : pas de prestige ${n} après ${minutes(LIMITE_S)}. ${bilan}`);
      return;
    }
    const gagnees = vendreFromagerie(etat);
    console.log(`Prestige ${String(n).padStart(2)} : ${bilan}, +${formater(gagnees)} étoiles (ici ${formater(etat.etoiles)})`);
    depenserEtoiles();
  }
}

/** Arrive dans une région dès qu'elle s'ouvre, avec les étoiles du Vallon déjà dépensées. */
function essayerRegion({ id, nom, etoilesRequises, multiplicateur }: ConfigRegion): void {
  etat = nouvelEtat();
  etat.prestiges = 1;
  etat.etoiles = new Decimal(etoilesRequises);
  depenserEtoiles();
  voyager(etat, id, 0);
  console.log(`\n${nom} (×${multiplicateur}), dès ${etoilesRequises} étoiles`);
  jouerPrestiges(PRESTIGES_PAR_REGION);
}

// ---------- Campagne ----------

let record = 0;
let derniereNouveaute = 0;

/** Pour le premier tour : temps passé entre deux ateliers ouverts ou deux ventes. */
function noterNouveaute(quoi: string): void {
  const attente = etat.tempsJeu - derniereNouveaute;
  derniereNouveaute = etat.tempsJeu;
  if (TRANQUILLE && etat.affinages === 0 && attente > 15 * 60) console.log(`    ${heures()} : ${quoi} (${etat.region}) après ${minutes(attente)}`);
}

const heures = () => `${(etat.tempsJeu / 3600).toFixed(1).padStart(5)} h`;

function noterRecord(): void {
  if (etat.ateliers.length <= record) return;
  record = etat.ateliers.length;
  if (record % 5 === 0) console.log(`  ${heures()} : atelier ${record} ouvert pour la première fois`);
}

/** Achète l'amélioration de cave la moins chère tant qu'il reste des meules. */
function depenserMeules(): void {
  for (;;) {
    const prix = CAVE.map(({ id }) => ({ id, cout: coutCave(etat, id) ?? Infinity })).sort((a, b) => a.cout - b.cout);
    if (!acheterCave(etat, prix[0]!.id)) return;
  }
}

/** Va dans la dernière région ouverte. Les gains des régions quittées sont négligés. */
function avancer(): void {
  const but = REGIONS.filter(({ id }) => regionOuverte(etat, id)).at(-1)!.id;
  if (but === etat.region) return;
  voyager(etat, but, 0);
  if (etat.affinages === 0) console.log(`  ${heures()} : arrivée, ${but}`);
}

/** Vend quand les étoiles doublent, ou dès que la vente ouvre la région suivante. */
function venteUtile(): boolean {
  const possibles = etoilesPossibles(etat);
  if (possibles.lte(0)) return false;
  const suivante = REGIONS.find(({ id }) => !regionOuverte(etat, id));
  return possibles.gte(etat.etoiles) || (suivante !== undefined && possibles.add(etoilesTotales(etat)).gte(etoilesRequises(etat, suivante.id)))
    // ou dès que la vente permet d'affiner
    || possibles.add(etoilesTotales(etat)).gte(seuilAffinage(etat.affinages));
}

function jouerCampagne(): void {
  let debut = 0;
  let ventes = 0;
  let pire = 0;
  while (etat.tempsJeu < HEURES * 3600 && record < ATELIERS.length) {
    debutPartie = dernierAchat = etat.tempsJeu;
    plusLongueAttente = 0;
    while (!venteUtile() && etat.tempsJeu < HEURES * 3600) {
      agir();
      tick(etat, PAS);
      acheterTantQuePossible();
    }
    pire = Math.max(pire, plusLongueAttente);
    noterNouveaute('vente');
    const gain = vendreFromagerie(etat);
    ventes++;
    if (TRANQUILLE && etat.affinages === 0) console.log(`    ${heures()} : vente ${ventes} (${etat.region}), +${formater(gain)} étoiles, partie de ${minutes(tempsPartie())}`);
    depenserEtoiles();
    avancer();
    if (meulesPossibles(etat).lte(0)) continue;
    const gagnees = affiner(etat);
    depenserMeules();
    const cave = CAVE.map(({ id }) => etat.cave[id]).join('/');
    console.log(`${heures()} : affinage ${etat.affinages} après ${((etat.tempsJeu - debut) / 3600).toFixed(1)} h et ${ventes} ventes, +${formater(gagnees)} meules (${formater(etat.meules)}), cave ${cave}, attente max ${minutes(pire)}, étiquettes ${nombreEtiquettes(etat.collection)}`);
    avancer();
    [debut, ventes, pire] = [etat.tempsJeu, 0, 0];
  }
  console.log(`Fin à ${heures()} : ${record} ateliers au mieux, ${lingotsGagnes} lingots gagnés, ${nombreEtiquettes(etat.collection)} étiquettes sur ${ETIQUETTES_MAX} (${fromagesComplets(etat.collection)} fromages complets)`);
}

if (CAMPAGNE) {
  jouerCampagne();
  process.exit();
}

console.log(`${REGIONS[0]!.nom}, première partie`);
jouerPrestiges(PRESTIGES);
console.log(`\nTemps de jeu total : ${(etat.tempsJeu / 3600).toFixed(1)} h, ${lingotsGagnes} lingots gagnés`);
console.log(`Améliorations : ${AMELIORATIONS.map((a) => `${a.nom} ${etat.ameliorations[a.id]}`).join(', ')}`);
REGIONS.slice(1).forEach(essayerRegion);
