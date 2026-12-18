import { boite, degrade, ENCRE, forme, ligne, ombre, ovale, rond, type Ctx } from './dessin.ts';

const POIL = { clair: '#f7e2c8', moyen: '#e0b88f', fonce: '#bd8a63' };
const ROSE = '#ffa9a0';

/** Trait cerné d'encre : queue, bras, manche de louche. */
function membre(c: Ctx, couleur: string, epaisseur: number, tracer: () => void): void {
  ligne(c, ENCRE, epaisseur + 3.4, tracer);
  ligne(c, couleur, epaisseur, tracer);
}

function visage(c: Ctx, cligne: boolean): void {
  ovale(c, 10, -32, 9.5, 6.5, '#fff6ea');
  ovale(c, -7, -33, 4, 2.6, 'rgba(255,120,110,.5)');
  for (const x of [0, 14]) {
    if (cligne) {
      ligne(c, ENCRE, 1.8, () => { c.moveTo(x - 2.5, -40); c.lineTo(x + 2.5, -40); });
      continue;
    }
    ovale(c, x, -40, 3.2, 4.4, '#3a1c0e');
    ovale(c, x + 1, -41.8, 1.2, 1.5, '#fff');
  }
  ovale(c, 12, -35, 3, 2.2, '#ff7d7d', 1.4);
  ligne(c, ENCRE, 1.4, () => {
    c.moveTo(7, -31);
    c.quadraticCurveTo(9.5, -28.5, 12, -31);
    c.quadraticCurveTo(14, -28.5, 16, -31);
  });
}

function tete(c: Ctx, cligne: boolean): void {
  for (const x of [-13, 19]) {
    rond(c, x, -52, 9.5, POIL.moyen);
    rond(c, x, -51.5, 5.8, ROSE, 0);
  }
  ovale(c, 3, -39, 18, 15.5, degrade(c, -55, -24, POIL.clair, POIL.moyen), 2);
  visage(c, cligne);
}

function toque(c: Ctx): void {
  forme(c, degrade(c, -76, -50, '#ffffff', '#f0e3d4'), () => {
    c.moveTo(-6, -51);
    c.lineTo(-6, -60);
    c.arc(-6, -66, 6, Math.PI * 0.5, Math.PI * 1.6);
    c.arc(3, -70, 7, Math.PI * 1.1, Math.PI * 1.9);
    c.arc(12, -66, 6, Math.PI * 1.4, Math.PI * 0.5);
    c.lineTo(12, -51);
    c.quadraticCurveTo(3, -48, -6, -51);
  }, 1.8);
  ligne(c, '#dccab6', 1.3, () => { c.moveTo(-5, -56); c.quadraticCurveTo(3, -53, 11, -56); });
}

/** Cadre de la tête et de la toque, autour du point d'appui de la souris. */
const CADRE = { x: -28, y: -84, l: 64, h: 66 };
/** Têtes déjà dessinées : yeux ouverts et fermés. Refaites si la densité de l'écran change. */
let images: { echelle: number; ouverte: HTMLCanvasElement; fermee: HTMLCanvasElement } | null = null;

function dessinerTete(echelle: number, cligne: boolean): HTMLCanvasElement {
  const toile = document.createElement('canvas');
  toile.width = Math.ceil(CADRE.l * echelle);
  toile.height = Math.ceil(CADRE.h * echelle);
  const c = toile.getContext('2d')!;
  c.scale(echelle, echelle);
  c.translate(-CADRE.x, -CADRE.y);
  tete(c, cligne);
  toque(c);
  return toile;
}

/** La tête a beaucoup de détails : la même image sert à tous les étages. */
function imageTete(echelle: number, cligne: boolean): HTMLCanvasElement {
  if (images?.echelle !== echelle) {
    images = { echelle, ouverte: dessinerTete(echelle, false), fermee: dessinerTete(echelle, true) };
  }
  return cligne ? images.fermee : images.ouverte;
}

/** Le fromager du jeu : une souris en tablier et toque, qui remue la cuve avec sa louche. */
export function souris(c: Ctx, x: number, y: number, tablier: string, temps: number, active: boolean, echelle: number): void {
  const rythme = active ? Math.sin(temps * 4) : 0;
  const souffle = active ? Math.abs(rythme) * 1.6 : Math.sin(temps * 2) * 0.6;
  ombre(c, x, y, 18);
  c.save();
  c.translate(x, y);
  membre(c, ROSE, 2.6, () => { c.moveTo(-10, -7); c.bezierCurveTo(-28, 0, -20, -18, -28, -22 + rythme * 2); });
  for (const px of [-6, 7]) ovale(c, px, -2.5, 6.5, 3.6, '#ffb9ae', 1.8);
  c.translate(0, -souffle);
  ovale(c, 0, -15, 14, 13.5, degrade(c, -28, -2, POIL.moyen, POIL.fonce), 2);
  boite(c, -6, -24, 18, 21, 7, tablier, 1.8);
  boite(c, -1, -14, 9, 7, 2.5, 'rgba(255,255,255,.4)', 0);
  boite(c, -9, -28, 22, 6, 3, '#ff5f4a', 1.6);
  c.save();
  c.rotate(rythme * 0.025);
  const image = imageTete(echelle, temps % 3.7 < 0.12);
  c.drawImage(image, CADRE.x, CADRE.y, image.width / echelle, image.height / echelle);
  c.restore();
  const main = 25 + rythme * 4;
  membre(c, '#d89a5f', 2, () => { c.moveTo(main - 2, -32); c.lineTo(main + 13, -42); });
  membre(c, POIL.clair, 5, () => { c.moveTo(7, -18); c.quadraticCurveTo(17, -15, main - 1, -29); });
  c.restore();
}
