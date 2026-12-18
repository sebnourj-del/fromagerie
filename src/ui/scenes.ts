import { TRANSPORT, VENTE } from '../config/navettes.ts';
import { capacite } from '../core/formules.ts';
import type { Etape, Etat } from '../core/etat.ts';
import { effets, estAutomatique } from '../core/managers.ts';
import type { Decimal } from '../core/nombres.ts';
import { boite, degrade, ENCRE, forme, meule, ombre, pile, reflet, rond, souris, texteCerne, type Ctx, type Pate } from './dessin.ts';

/** Dimensions en pixels CSS. Elles doivent rester égales à celles de style.css. */
export const PUITS = 76;
export const HAUTEUR_SURFACE = 336;
export const HAUTEUR_ETAGE = 176;
/** Hauteur du sol dans chaque rangée. */
const SOL_SURFACE = 168;
const SOL_ETAGE = 108;
const CENTRE_PUITS = PUITS / 2;

interface Ambiance extends Pate {
  mur: [string, string];
  brique: string;
  sol: string;
  tablier: string;
}

const AMBIANCES: readonly Ambiance[] = [
  { clair: '#fffdf2', fonce: '#e9dfc4', trous: '#d3c6a3', mur: ['#f6b25f', '#de8541'], brique: '#c96d30', sol: '#8c4a2b', tablier: '#3fa9f5' },
  { clair: '#ffd95c', fonce: '#eb9b1c', trous: '#c97a0c', mur: ['#63c3ab', '#358f86'], brique: '#267a75', sol: '#1f5a5c', tablier: '#ff6b57' },
  { clair: '#eaf3ff', fonce: '#b3c8ea', trous: '#4f7fd0', mur: ['#8d86e0', '#5d52b8'], brique: '#4b419f', sol: '#352c78', tablier: '#ffc933' },
  { clair: '#fffaf0', fonce: '#d9cdb8', trous: '#8a7f78', mur: ['#f58fa8', '#cf5579'], brique: '#b5416a', sol: '#7c2a4c', tablier: '#6cc04a' },
  { clair: '#ffc27a', fonce: '#e0752a', trous: '#b8541a', mur: ['#8fd16a', '#559b3f'], brique: '#478636', sol: '#2f5c2c', tablier: '#8d5be0' },
  { clair: '#fff0a8', fonce: '#e8bf3c', trous: '#b98f16', mur: ['#ff8b6b', '#d14f45'], brique: '#b23b3b', sol: '#74262f', tablier: '#3fa9f5' },
  { clair: '#ffffff', fonce: '#cfe0dc', trous: '#8fb5ad', mur: ['#6ab6f0', '#3a78c9'], brique: '#2f65b3', sol: '#22427c', tablier: '#ff9f2e' },
  { clair: '#d7c4a8', fonce: '#8c6f58', trous: '#55402f', mur: ['#c99be8', '#8f57c0'], brique: '#7b47a9', sol: '#4d2a72', tablier: '#ffe14d' },
];

export const ambiance = (index: number): Ambiance => AMBIANCES[index % AMBIANCES.length]!;

/** Un gain qui s'envole au-dessus du marché. */
export interface Envol {
  texte: string;
  age: number;
}

/** Nombre de meules à montrer : une pile pleine (9) vaut trois chargements. */
function meulesVisibles(stock: Decimal, chargementPlein: Decimal): number {
  if (stock.lte(0)) return 0;
  return Math.min(9, Math.max(1, Math.ceil(stock.div(chargementPlein).toNumber() * 3)));
}

// ---------- Décors fixes, dessinés une fois ----------

function decorPuits(c: Ctx, haut: number, bas: number): void {
  c.fillStyle = '#241a3f';
  c.fillRect(0, haut, PUITS, bas - haut);
  c.fillStyle = '#39295e';
  c.fillRect(6, haut, PUITS - 12, bas - haut);
  c.fillStyle = '#8f86ac';
  for (const x of [11, PUITS - 16]) c.fillRect(x, haut, 5, bas - haut);
  c.fillStyle = '#54437f';
  for (let y = haut + 10; y < bas; y += 22) c.fillRect(16, y, PUITS - 32, 4);
  c.fillStyle = ENCRE;
  c.fillRect(PUITS - 3, haut, 4, bas - haut);
}

function nuage(c: Ctx, x: number, y: number, t: number): void {
  c.fillStyle = '#ffffffd9';
  c.beginPath();
  for (const [dx, dy, r] of [[0, 0, 12], [14, -6, 15], [31, 0, 11]] as const) c.arc(x + dx * t, y + dy * t, r * t, 0, 7);
  c.fill();
}

function etalDuMarche(c: Ctx, x: number, sol: number): void {
  ombre(c, x, sol + 2, 42);
  boite(c, x - 34, sol - 30, 68, 30, 5, degrade(c, sol - 30, sol, '#d99552', '#a9602c'));
  for (const [i, dx] of [-20, 0, 20].entries()) meule(c, x + dx, sol - 29, 18, 11, ambiance(i));
  for (const dx of [-31, 27]) boite(c, x + dx, sol - 72, 5, 44, 1, '#f2d6a8', 2);
  for (let i = 0; i < 5; i++) {
    const gauche = x - 40 + i * 16;
    forme(c, i % 2 ? '#fff' : '#ff5a52', () => {
      c.moveTo(gauche, sol - 84);
      c.lineTo(gauche + 16, sol - 84);
      c.lineTo(gauche + 16, sol - 67);
      c.arc(gauche + 8, sol - 67, 8, 0, Math.PI);
      c.closePath();
    }, 2);
  }
}

function decorSurface(c: Ctx, l: number): void {
  const sol = SOL_SURFACE;
  c.fillStyle = degrade(c, 0, sol, '#58c6ff', '#d5f5ff');
  c.fillRect(0, 0, l, sol);
  rond(c, l - 40, 34, 17, '#ffe14d', 0.01);
  nuage(c, 120, 40, 1);
  nuage(c, l - 130, 62, 0.7);
  for (const [x, r, couleur] of [[130, 78, '#8fdc6a'], [l - 60, 92, '#7acb5a'], [l / 2 + 40, 60, '#a0e57a']] as const) {
    c.fillStyle = couleur;
    c.beginPath();
    c.ellipse(x, sol, r * 1.5, r * 0.75, 0, Math.PI, 0);
    c.fill();
  }
  c.fillStyle = '#6cc04a';
  c.fillRect(0, sol - 12, l, 14);
  c.fillStyle = degrade(c, sol, HAUTEUR_SURFACE, '#a8754a', '#6f4632');
  c.fillRect(0, sol, l, HAUTEUR_SURFACE - sol);
  boite(c, PUITS - 2, sol - 3, l - PUITS + 8, 15, 0, '#8b84a3');
  c.fillStyle = '#fff3c4';
  for (let x = PUITS + 14; x < l; x += 30) c.fillRect(x, sol + 3, 15, 3);
  etalDuMarche(c, l - 44, sol - 2);
  decorPuits(c, 62, HAUTEUR_SURFACE);
  toitDuPuits(c);
}

function toitDuPuits(c: Ctx): void {
  forme(c, degrade(c, 14, 62, '#ff7a62', '#d93a3a'), () => {
    c.moveTo(-6, 62);
    c.lineTo(PUITS + 8, 62);
    c.lineTo(PUITS - 12, 22);
    c.lineTo(12, 22);
    c.closePath();
  }, 3);
  reflet(c, CENTRE_PUITS, 29, 20, 2);
  rond(c, CENTRE_PUITS, 47, 11, '#ffc933');
  rond(c, CENTRE_PUITS, 47, 3.5, '#8f86ac', 2);
}

function decorEtage(c: Ctx, l: number, index: number): void {
  const a = ambiance(index);
  c.fillStyle = degrade(c, 0, SOL_ETAGE, a.mur[0], a.mur[1]);
  c.fillRect(0, 0, l, SOL_ETAGE);
  c.fillStyle = a.brique;
  c.globalAlpha = 0.45;
  for (let i = 0; i < 12; i++) {
    const x = PUITS + 16 + ((i * 97) % Math.max(60, l - PUITS - 50));
    c.beginPath();
    c.roundRect(x, 12 + ((i * 41) % 76), 24, 10, 3);
    c.fill();
  }
  c.globalAlpha = 1;
  c.fillStyle = degrade(c, SOL_ETAGE, HAUTEUR_ETAGE, a.sol, '#2a1c45');
  c.fillRect(0, SOL_ETAGE, l, HAUTEUR_ETAGE - SOL_ETAGE);
  c.fillStyle = ENCRE;
  c.fillRect(0, SOL_ETAGE - 1, l, 3);
  // Étagère d'affinage
  const ex = l - 74;
  boite(c, ex, 42, 62, 7, 2, '#b8733a', 2);
  for (const dx of [12, 31, 50]) meule(c, ex + dx, 41, 17, 11, a);
  // Poutre du plafond
  boite(c, PUITS, -4, l - PUITS + 6, 13, 0, degrade(c, 0, 9, '#b8733a', '#8a4d26'));
  decorPuits(c, 0, HAUTEUR_ETAGE);
}

// ---------- Éléments animés ----------

/** Rappelle qu'une étape sans manager attend un appui. */
function invite(c: Ctx, etape: Etape, aFaire: boolean, x: number, y: number, temps: number): void {
  if (estAutomatique(etape) || etape.enMarche || !aFaire) return;
  texteCerne(c, 'Touche !', x, y + Math.sin(temps * 5) * 3, 16, '#ffe14d');
}

const capaciteTransport = (etat: Etat) => capacite(TRANSPORT, etat.transport.niveau, effets(etat, 'transport').force);
const capaciteVente = (etat: Etat) => capacite(VENTE, etat.vente.niveau, effets(etat, 'vente').force);

/** Position du monte-charge en étages (0 = quai). */
function positionMonteCharge(etat: Etat): number {
  const { phase, etage, reste, duree } = etat.transport;
  const avance = duree > 0 ? 1 - reste / duree : 1;
  if (phase === 'repos') return 0;
  if (phase === 'chargement') return etage;
  return phase === 'aller' ? etage - 1 + avance : etage * (1 - avance);
}

/** Hauteur du plancher de la cabine, mesurée depuis le haut de la surface. */
function hauteurCabine(etages: number): number {
  const premier = HAUTEUR_SURFACE + SOL_ETAGE;
  if (etages <= 1) return SOL_SURFACE + (premier - SOL_SURFACE) * etages;
  return premier + (etages - 1) * HAUTEUR_ETAGE;
}

/** Dessine la partie du monte-charge visible dans une rangée qui commence à `hautRangee`. */
function monteCharge(c: Ctx, etat: Etat, hautRangee: number, debutCable: number): void {
  const y = hauteurCabine(positionMonteCharge(etat)) - hautRangee;
  if (y > debutCable) {
    c.fillStyle = ENCRE;
    c.fillRect(CENTRE_PUITS - 2, debutCable, 4, Math.max(0, y - 46 - debutCable));
  }
  if (y < -10 || y > HAUTEUR_SURFACE + 60) return;
  boite(c, CENTRE_PUITS - 25, y - 48, 50, 48, 6, degrade(c, y - 48, y, '#ffe07a', '#f0991e'), 3);
  boite(c, CENTRE_PUITS - 19, y - 40, 38, 33, 4, '#5a3c22', 2);
  const nombre = meulesVisibles(etat.transport.charge, capaciteTransport(etat));
  for (let i = 0; i < Math.min(3, nombre); i++) meule(c, CENTRE_PUITS, y - 8 - i * 10, 28, 11, ambiance(i));
  boite(c, CENTRE_PUITS - 25, y - 9, 50, 9, 3, '#e2353f', 2.5);
}

/** La camionnette est une part de fromage sur roues. */
function camionnette(c: Ctx, x: number, sol: number, sens: number, temps: number, roule: boolean, pleine: boolean): void {
  const cahot = roule ? Math.sin(temps * 22) * 0.8 : 0;
  ombre(c, x, sol + 1, 34);
  c.save();
  c.translate(x, sol + cahot);
  c.scale(sens, 1);
  if (pleine) for (const dx of [-18, -2]) meule(c, dx, -33, 18, 11, ambiance(1));
  forme(c, degrade(c, -42, -8, '#ffe169', '#ffb01f'), () => {
    c.moveTo(-32, -8);
    c.lineTo(-32, -34);
    c.lineTo(10, -34);
    c.quadraticCurveTo(28, -32, 34, -18);
    c.lineTo(34, -8);
    c.closePath();
  }, 3);
  for (const [tx, ty, r] of [[-22, -18, 4.5], [-9, -25, 3], [-6, -14, 3.5]] as const) rond(c, tx, ty, r, '#e58e10', 1.5);
  boite(c, 8, -29, 16, 12, 4, '#c8f1ff', 2);
  for (const rx of [-18, 19]) {
    rond(c, rx, -5, 8, '#463a68', 3);
    rond(c, rx, -5, 3, '#fff', 1.5);
  }
  c.restore();
}

function dessinerVente(c: Ctx, etat: Etat, l: number, temps: number): void {
  const { phase, reste, duree, charge } = etat.vente;
  const avance = duree > 0 ? 1 - reste / duree : 1;
  const depart = PUITS + 124;
  const arrivee = Math.max(depart + 10, l - 112);
  const trajet = phase === 'aller' ? avance : phase === 'retour' ? 1 - avance : 0;
  const roule = phase === 'aller' || phase === 'retour';
  const sens = phase === 'retour' ? -1 : 1;
  camionnette(c, depart + (arrivee - depart) * trajet, SOL_SURFACE + 5, sens, temps, roule, charge.gt(0));
}

function dessinerEnvols(c: Ctx, envols: Envol[], l: number): void {
  for (const e of envols) {
    c.globalAlpha = Math.min(1, (1.6 - e.age) * 2);
    texteCerne(c, e.texte, l - 62, 92 - e.age * 34, 20, '#ffe14d');
  }
  c.globalAlpha = 1;
}

/** Cuve en cuivre : les bulles et la louche ne bougent que si l'atelier travaille. */
function cuve(c: Ctx, x: number, sol: number, progression: number, temps: number, active: boolean): void {
  ombre(c, x, sol, 30);
  forme(c, degrade(c, sol - 42, sol, '#ffb27a', '#c0562a'), () => {
    c.moveTo(x - 29, sol - 40);
    c.lineTo(x + 29, sol - 40);
    c.quadraticCurveTo(x + 29, sol - 2, x + 14, sol - 2);
    c.lineTo(x - 14, sol - 2);
    c.quadraticCurveTo(x - 29, sol - 2, x - 29, sol - 40);
  }, 3);
  reflet(c, x - 17, sol - 22, 3, 10);
  forme(c, '#fffdf2', () => c.ellipse(x, sol - 40, 30, 7, 0, 0, Math.PI * 2), 3);
  if (active) {
    for (let i = 0; i < 3; i++) {
      const vie = (temps * 0.9 + i / 3) % 1;
      c.globalAlpha = 1 - vie;
      rond(c, x - 14 + i * 14, sol - 43 - vie * 16, 2 + vie * 3, '#fff', 1.5);
    }
    c.globalAlpha = 1;
  }
  boite(c, x - 26, sol - 14, 52, 9, 4.5, ENCRE, 2);
  const avance = 48 * Math.min(1, progression);
  if (avance > 3) {
    c.fillStyle = '#8fe35a';
    c.beginPath();
    c.roundRect(x - 24, sol - 12, avance, 5, 2.5);
    c.fill();
  }
}

// ---------- Rangées ----------

/** Canvas d'une rangée, avec son décor gardé en mémoire. */
export class Scene {
  readonly canvas = document.createElement('canvas');
  private readonly decor = document.createElement('canvas');
  private readonly index: number;
  private largeur = 0;
  private echelle = 1;

  /** `index` : -1 pour la surface, sinon le numéro de l'atelier. */
  constructor(index: number) {
    this.index = index;
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  private get hauteur(): number {
    return this.index < 0 ? HAUTEUR_SURFACE : HAUTEUR_ETAGE;
  }

  private ajuster(largeur: number): void {
    const echelle = Math.min(2, window.devicePixelRatio || 1);
    if (largeur === this.largeur && echelle === this.echelle) return;
    this.largeur = largeur;
    this.echelle = echelle;
    for (const toile of [this.canvas, this.decor]) {
      toile.width = Math.round(largeur * echelle);
      toile.height = Math.round(this.hauteur * echelle);
    }
    const c = this.decor.getContext('2d')!;
    c.setTransform(echelle, 0, 0, echelle, 0, 0);
    if (this.index < 0) decorSurface(c, largeur);
    else decorEtage(c, largeur, this.index);
  }

  dessiner(etat: Etat, largeur: number, temps: number, envols: Envol[]): void {
    if (largeur <= 0) return;
    this.ajuster(largeur);
    const c = this.canvas.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.decor, 0, 0);
    c.setTransform(this.echelle, 0, 0, this.echelle, 0, 0);
    if (this.index < 0) this.dessinerSurface(c, etat, temps, envols);
    else this.dessinerEtage(c, etat, temps);
  }

  private dessinerSurface(c: Ctx, etat: Etat, temps: number, envols: Envol[]): void {
    monteCharge(c, etat, 0, 58);
    pile(c, PUITS + 48, SOL_SURFACE, meulesVisibles(etat.quai, capaciteVente(etat)), ambiance(1));
    dessinerVente(c, etat, this.largeur, temps);
    invite(c, etat.transport, etat.ateliers.some((a) => a.stock.gt(0)), CENTRE_PUITS, SOL_SURFACE - 62, temps);
    invite(c, etat.vente, etat.quai.gt(0), PUITS + 124, SOL_SURFACE - 54, temps);
    dessinerEnvols(c, envols, this.largeur);
  }

  private dessinerEtage(c: Ctx, etat: Etat, temps: number): void {
    const atelier = etat.ateliers[this.index];
    if (!atelier) return;
    const a = ambiance(this.index);
    const active = estAutomatique(atelier) || atelier.enMarche;
    const centreCuve = PUITS + 180;
    pile(c, PUITS + 48, SOL_ETAGE, meulesVisibles(atelier.stock, capaciteTransport(etat)), a);
    souris(c, centreCuve - 48, SOL_ETAGE, a.tablier, temps + this.index, 1, active);
    cuve(c, centreCuve, SOL_ETAGE, atelier.progression, temps + this.index, active);
    invite(c, atelier, true, centreCuve, SOL_ETAGE - 56, temps);
    monteCharge(c, etat, HAUTEUR_SURFACE + this.index * HAUTEUR_ETAGE, 0);
  }
}
