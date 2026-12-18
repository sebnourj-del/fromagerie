/** Formes cartoon partagées : contour épais, volume et reflet. */
export type Ctx = CanvasRenderingContext2D;

export const ENCRE = '#2c2150';

export function degrade(c: Ctx, y0: number, y1: number, haut: string, bas: string): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, haut);
  g.addColorStop(1, bas);
  return g;
}

/** Remplit puis cerne la forme tracée par `tracer`. */
export function forme(c: Ctx, remplissage: string | CanvasGradient, tracer: () => void, trait = 2.5): void {
  c.beginPath();
  tracer();
  c.fillStyle = remplissage;
  c.fill();
  c.lineWidth = trait;
  c.lineJoin = 'round';
  c.strokeStyle = ENCRE;
  c.stroke();
}

export function boite(c: Ctx, x: number, y: number, l: number, h: number, r: number, couleur: string | CanvasGradient, trait = 2.5): void {
  forme(c, couleur, () => c.roundRect(x, y, l, h, r), trait);
}

export function rond(c: Ctx, x: number, y: number, r: number, couleur: string | CanvasGradient, trait = 2.5): void {
  forme(c, couleur, () => c.arc(x, y, r, 0, Math.PI * 2), trait);
}

function tache(c: Ctx, x: number, y: number, rx: number, ry: number, couleur: string): void {
  c.fillStyle = couleur;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

export const ombre = (c: Ctx, x: number, y: number, largeur: number) => tache(c, x, y, largeur, 4, 'rgba(25,12,50,.28)');
export const reflet = (c: Ctx, x: number, y: number, rx: number, ry: number) => tache(c, x, y, rx, ry, 'rgba(255,255,255,.5)');

export interface Pate {
  clair: string;
  fonce: string;
  trous: string;
}

/** Une meule posée sur sa base (x = centre, y = bas). */
export function meule(c: Ctx, x: number, y: number, l: number, h: number, pate: Pate): void {
  boite(c, x - l / 2, y - h, l, h, h * 0.45, degrade(c, y - h, y, pate.clair, pate.fonce), 2);
  tache(c, x - l * 0.2, y - h * 0.4, l * 0.07, h * 0.14, pate.trous);
  tache(c, x + l * 0.2, y - h * 0.5, l * 0.09, h * 0.17, pate.trous);
  reflet(c, x - l * 0.05, y - h * 0.82, l * 0.28, h * 0.08);
}

/** Pile de meules en pyramide : 4, puis 3, puis 2. */
export function pile(c: Ctx, x: number, y: number, nombre: number, pate: Pate): void {
  let reste = nombre;
  for (let rang = 0; rang < 3 && reste > 0; rang++) {
    const dansLeRang = Math.min(reste, 4 - rang);
    for (let i = 0; i < dansLeRang; i++) meule(c, x + (i - (3 - rang) / 2) * 18, y - rang * 11, 18, 11, pate);
    reste -= dansLeRang;
  }
}

/** Le fromager du jeu : une souris en tablier et toque. `sens` = -1 pour regarder à gauche. */
export function souris(c: Ctx, x: number, y: number, tablier: string, temps: number, sens = 1, active = true): void {
  const saut = active ? Math.abs(Math.sin(temps * 5)) * 2.5 : 0;
  const bras = active ? Math.sin(temps * 5) * 5 : 0;
  ombre(c, x, y, 15);
  c.save();
  c.translate(x, y - saut);
  c.scale(sens, 1);
  // Queue
  c.beginPath();
  c.moveTo(-10, -6);
  c.quadraticCurveTo(-24, -2, -22, -16);
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.strokeStyle = ENCRE;
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = '#ffb3c4';
  c.stroke();
  // Corps et tablier
  forme(c, '#b9b5cf', () => c.ellipse(0, -14, 13, 14, 0, 0, Math.PI * 2));
  boite(c, -6, -20, 17, 18, 5, tablier, 2);
  // Tête, oreilles, museau
  rond(c, -8, -44, 8, '#b9b5cf');
  tache(c, -8, -44, 4, 4, '#ffb3c4');
  forme(c, degrade(c, -46, -22, '#d6d3e6', '#aaa5c4'), () => c.ellipse(2, -33, 14, 12, 0, 0, Math.PI * 2));
  rond(c, 16, -31, 3, '#ff7d98', 2);
  tache(c, 7, -36, 2.2, 3, ENCRE);
  tache(c, 7.7, -37, 0.8, 1, '#fff');
  tache(c, 5, -29, 3, 1.8, 'rgba(255,120,150,.5)');
  // Toque
  forme(c, '#fff', () => {
    c.moveTo(-6, -43);
    c.lineTo(-7, -51);
    c.arc(-5, -55, 5, Math.PI * 0.6, Math.PI * 1.6);
    c.arc(2, -58, 6, Math.PI * 1.1, Math.PI * 1.95);
    c.arc(8, -54, 5, Math.PI * 1.4, Math.PI * 0.4);
    c.lineTo(9, -44);
    c.closePath();
  }, 2);
  // Bras
  forme(c, '#d6d3e6', () => c.ellipse(13, -17 + bras, 7, 4, -0.3, 0, Math.PI * 2), 2);
  c.restore();
}

/** Texte blanc cerné, pour les gains qui s'envolent. */
export function texteCerne(c: Ctx, texte: string, x: number, y: number, taille: number, couleur = '#fff'): void {
  c.font = `900 ${taille}px ui-rounded, "Arial Rounded MT Bold", Nunito, "Trebuchet MS", system-ui, sans-serif`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 5;
  c.strokeStyle = ENCRE;
  c.strokeText(texte, x, y);
  c.fillStyle = couleur;
  c.fillText(texte, x, y);
}
