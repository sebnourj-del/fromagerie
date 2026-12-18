import type { IdRegion } from '../config/regions.ts';
import { TRANSPORT, VENTE } from '../config/navettes.ts';
import { capacite } from '../core/formules.ts';
import type { Etape, Etat } from '../core/etat.ts';
import { effets, estAutomatique } from '../core/managers.ts';
import type { Decimal } from '../core/nombres.ts';
import { ambiance, CENTRE_CUVE, CENTRE_PUITS, decorEtage, decorSurface, HAUTEUR_ETAGE, HAUTEUR_SURFACE, PUITS, SOL_ETAGE, SOL_SURFACE } from './decors.ts';
import { boite, degrade, ENCRE, forme, ligne, meule, ombre, ovale, pile, reflet, rond, texteCerne, type Ctx } from './dessin.ts';
import { PAYSAGES } from './paysages.ts';
import { souris } from './souris.ts';

/** Au-delà, l'œil ne voit plus la différence et le dessin coûte plus cher. */
const DENSITE_MAX = 3;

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
  boite(c, CENTRE_PUITS - 25, y - 50, 50, 50, 9, degrade(c, y - 50, y, '#ffd860', '#f2a12b'));
  boite(c, CENTRE_PUITS - 19, y - 41, 38, 34, 5, degrade(c, y - 41, y - 7, '#5a331d', '#8a5430'), 1.6);
  const nombre = meulesVisibles(etat.transport.charge, capaciteTransport(etat));
  for (let i = 0; i < Math.min(3, nombre); i++) meule(c, CENTRE_PUITS, y - 8 - i * 9, 28, 13, ambiance(i));
  boite(c, CENTRE_PUITS - 27, y - 9, 54, 9, 4, degrade(c, y - 9, y, '#ff7a62', '#d9402f'));
  reflet(c, CENTRE_PUITS - 8, y - 46, 11, 1.5);
  rond(c, CENTRE_PUITS, y - 51, 4, '#d9d3cb', 1.6);
}

/** La camionnette est une part de fromage sur roues. */
function camionnette(c: Ctx, x: number, sol: number, sens: number, temps: number, roule: boolean, pleine: boolean): void {
  const cahot = roule ? Math.sin(temps * 22) * 0.8 : 0;
  ombre(c, x, sol + 1, 34);
  c.save();
  c.translate(x, sol + cahot);
  c.scale(sens, 1);
  if (pleine) for (const dx of [-18, -2]) meule(c, dx, -33, 18, 11, ambiance(1));
  forme(c, degrade(c, -42, -8, '#ffe27a', '#fbb02d'), () => {
    c.moveTo(-34, -8);
    c.lineTo(-34, -32);
    c.quadraticCurveTo(-34, -37, -29, -37);
    c.lineTo(11, -37);
    c.quadraticCurveTo(24, -36, 29, -22);
    c.quadraticCurveTo(37, -21, 37, -14);
    c.lineTo(37, -8);
    c.closePath();
  });
  boite(c, -33, -13, 69, 5, 1, '#ff6b52', 0);
  for (const [tx, ty, r] of [[-24, -22, 4.5], [-11, -29, 3], [-8, -19, 3.5]] as const) rond(c, tx, ty, r, '#ee9a1f', 0);
  forme(c, degrade(c, -33, -19, '#e2f7ff', '#8fd6f5'), () => {
    c.moveTo(5, -33);
    c.lineTo(11, -33);
    c.quadraticCurveTo(20, -32, 24, -21);
    c.lineTo(5, -21);
    c.closePath();
  }, 1.8);
  reflet(c, -18, -34, 9, 1.2);
  ovale(c, 34, -17, 2.2, 3, '#fff7c9', 1.3);
  for (const rx of [-19, 20]) {
    rond(c, rx, -5, 8, '#5a4036');
    rond(c, rx, -5, 3.6, '#f4e6d4', 1.3);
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
  // Sur la Lune, la camionnette avance par petits bonds.
  const bond = etat.region === 'lune' && roule ? Math.abs(Math.sin(temps * 3)) * 12 : 0;
  camionnette(c, depart + (arrivee - depart) * trajet, SOL_SURFACE + 5 - bond, sens, temps, roule, charge.gt(0));
}

function dessinerEnvols(c: Ctx, envols: Envol[], l: number): void {
  for (const e of envols) {
    c.globalAlpha = Math.min(1, (1.6 - e.age) * 2);
    texteCerne(c, e.texte, l - 62, 92 - e.age * 34, 20, '#ffe14d');
  }
  c.globalAlpha = 1;
}

/** La cuve, immobile, est dans le décor. Ici : sa barre d'avancement, et le lait qui fume si l'atelier travaille. */
function cuveAnimee(c: Ctx, x: number, sol: number, progression: number, temps: number, active: boolean): void {
  if (active) vapeur(c, x, sol - 42, temps);
  const avance = 41 * Math.min(1, progression);
  if (avance > 4) boite(c, x - 20.5, sol - 19.5, avance, 6, 3, '#ffc94e', 0);
}

/** Remous dans le lait, et trois volutes qui montent. */
function vapeur(c: Ctx, x: number, y: number, temps: number): void {
  ligne(c, '#ecdcc3', 1.6, () => c.ellipse(x, y, 16, 2.6, 0, temps * 4, temps * 4 + 4));
  for (let i = 0; i < 3; i++) {
    const vie = (temps * 0.5 + i / 3) % 1;
    c.globalAlpha = 0.6 * Math.sin(vie * Math.PI);
    ovale(c, x - 12 + i * 13 + Math.sin(vie * 5 + i) * 3, y - 6 - vie * 26, 4 + vie * 5, 4 + vie * 4, '#ffffff');
  }
  c.globalAlpha = 1;
}

// ---------- Rangées ----------

/** Canvas d'une rangée, avec son décor gardé en mémoire. */
export class Scene {
  readonly canvas = document.createElement('canvas');
  private readonly decor = document.createElement('canvas');
  private readonly index: number;
  private readonly region: IdRegion;
  private largeur = 0;
  private echelle = 1;
  private images = 0;

  /** `index` : -1 pour la surface, sinon le numéro de l'atelier. */
  constructor(index: number, region: IdRegion) {
    this.index = index;
    this.region = region;
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  private get hauteur(): number {
    return this.index < 0 ? HAUTEUR_SURFACE : HAUTEUR_ETAGE;
  }

  /** Place de la rangée dans la chaîne qui défile. */
  get haut(): number {
    return this.index < 0 ? 0 : HAUTEUR_SURFACE + this.index * HAUTEUR_ETAGE;
  }

  get bas(): number {
    return this.haut + this.hauteur;
  }

  /** Dessine le décor fixe, une seule fois par taille d'écran. */
  preparer(largeur: number): void {
    const echelle = Math.min(DENSITE_MAX, window.devicePixelRatio || 1);
    if (largeur === this.largeur && echelle === this.echelle) return;
    this.largeur = largeur;
    this.images = 0;
    this.echelle = echelle;
    for (const toile of [this.canvas, this.decor]) {
      toile.width = Math.round(largeur * echelle);
      toile.height = Math.round(this.hauteur * echelle);
    }
    const c = this.decor.getContext('2d')!;
    c.setTransform(echelle, 0, 0, echelle, 0, 0);
    if (this.index < 0) decorSurface(c, largeur, this.region);
    else decorEtage(c, largeur, this.index, this.region);
  }

  /** Rend la mémoire des images. Elles seront redessinées au prochain affichage. */
  liberer(): void {
    this.largeur = 0;
    for (const toile of [this.canvas, this.decor]) toile.width = toile.height = 0;
  }

  dessiner(etat: Etat, largeur: number, temps: number, envols: Envol[]): void {
    if (largeur <= 0) return;
    this.preparer(largeur);
    // Sans la cabine, une image sur deux suffit : 30 par seconde pour une souris qui remue sa cuve.
    if (this.images++ % 2 === 1 && !this.cabineIci(etat)) return;
    const c = this.canvas.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.decor, 0, 0);
    c.setTransform(this.echelle, 0, 0, this.echelle, 0, 0);
    if (this.index < 0) this.dessinerSurface(c, etat, temps, envols);
    else this.dessinerEtage(c, etat, temps);
  }

  /** Vrai si le monte-charge traverse cette rangée, ou la surface où roule la camionnette. */
  private cabineIci(etat: Etat): boolean {
    if (this.index < 0) return true;
    const y = hauteurCabine(positionMonteCharge(etat));
    return y > this.haut - 10 && y < this.bas + 60;
  }

  private dessinerSurface(c: Ctx, etat: Etat, temps: number, envols: Envol[]): void {
    PAYSAGES[this.region].anime?.(c, etat, this.largeur, SOL_SURFACE, temps);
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
    pile(c, PUITS + 48, SOL_ETAGE, meulesVisibles(atelier.stock, capaciteTransport(etat)), a);
    cuveAnimee(c, CENTRE_CUVE, SOL_ETAGE, atelier.progression, temps + this.index, active);
    souris(c, CENTRE_CUVE - 50, SOL_ETAGE + 1, a.tablier, temps + this.index, active, this.echelle);
    invite(c, atelier, true, CENTRE_CUVE, SOL_ETAGE - 60, temps);
    monteCharge(c, etat, HAUTEUR_SURFACE + this.index * HAUTEUR_ETAGE, 0);
  }
}
