/** Formes cartoon partagées : contour brun fin, volume et reflet. */
export type Ctx = CanvasRenderingContext2D;
export type Couleur = string | CanvasGradient;

export const ENCRE = '#4b2613';

export function degrade(c: Ctx, y0: number, y1: number, haut: string, bas: string): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, haut);
  g.addColorStop(1, bas);
  return g;
}

/** Dégradé horizontal à plusieurs tons, pour les objets ronds (cuve, tonneau, bidon). */
export function cylindre(c: Ctx, x0: number, x1: number, ...tons: string[]): CanvasGradient {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  tons.forEach((ton, i) => g.addColorStop(i / (tons.length - 1), ton));
  return g;
}

/** Remplit puis cerne la forme tracée par `tracer` (trait 0 = sans contour). */
export function forme(c: Ctx, remplissage: Couleur, tracer: () => void, trait = 2): void {
  c.beginPath();
  tracer();
  c.fillStyle = remplissage;
  c.fill();
  if (trait <= 0) return;
  c.lineWidth = trait;
  c.lineJoin = 'round';
  c.strokeStyle = ENCRE;
  c.stroke();
}

export function boite(c: Ctx, x: number, y: number, l: number, h: number, r: number, couleur: Couleur, trait = 2): void {
  forme(c, couleur, () => c.roundRect(x, y, l, h, r), trait);
}

export function rond(c: Ctx, x: number, y: number, r: number, couleur: Couleur, trait = 2): void {
  forme(c, couleur, () => c.arc(x, y, r, 0, Math.PI * 2), trait);
}

export function ovale(c: Ctx, x: number, y: number, rx: number, ry: number, couleur: Couleur, trait = 0): void {
  forme(c, couleur, () => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2), trait);
}

/** Trait arrondi sans remplissage. */
export function ligne(c: Ctx, couleur: string, epaisseur: number, tracer: () => void): void {
  c.beginPath();
  tracer();
  c.lineWidth = epaisseur;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = couleur;
  c.stroke();
}

/** Segment de droite, la brique de base des planches et des poutres. */
export function trait(c: Ctx, couleur: string, epaisseur: number, x0: number, y0: number, x1: number, y1: number): void {
  ligne(c, couleur, epaisseur, () => { c.moveTo(x0, y0); c.lineTo(x1, y1); });
}

/** Rectangle plein, sans contour. */
export function aplat(c: Ctx, couleur: Couleur, x: number, y: number, l: number, h: number): void {
  c.fillStyle = couleur;
  c.fillRect(x, y, l, h);
}

/** Halo de lumière douce. */
export function lueur(c: Ctx, x: number, y: number, r: number, teinte: string): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, teinte);
  g.addColorStop(1, 'rgba(255,236,160,0)');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

export const ombre = (c: Ctx, x: number, y: number, largeur: number) => ovale(c, x, y, largeur, 4, 'rgba(60,25,5,.3)');
export const reflet = (c: Ctx, x: number, y: number, rx: number, ry: number) => ovale(c, x, y, rx, ry, 'rgba(255,255,255,.55)');

export interface Pate {
  clair: string;
  fonce: string;
  trous: string;
}

/** Une meule posée sur sa base (x = centre, y = bas), vue légèrement de dessus. */
export function meule(c: Ctx, x: number, y: number, l: number, h: number, pate: Pate): void {
  const dessus = h * 0.24;
  const demi = l / 2;
  forme(c, cylindre(c, x - demi, x + demi, pate.clair, pate.clair, pate.fonce), () => {
    c.moveTo(x - demi, y - h + dessus);
    c.lineTo(x - demi, y - dessus);
    c.ellipse(x, y - dessus, demi, dessus, 0, Math.PI, 0, true);
    c.lineTo(x + demi, y - h + dessus);
  }, 1.6);
  ovale(c, x, y - h + dessus, demi, dessus, pate.clair, 1.6);
  ovale(c, x - l * 0.22, y - h * 0.3, l * 0.06, h * 0.11, pate.trous);
  ovale(c, x + l * 0.12, y - h * 0.36, l * 0.08, h * 0.13, pate.trous);
}

/** Pile de meules en pyramide : 4, puis 3, puis 2. */
export function pile(c: Ctx, x: number, y: number, nombre: number, pate: Pate): void {
  let reste = nombre;
  for (let rang = 0; rang < 3 && reste > 0; rang++) {
    const dansLeRang = Math.min(reste, 4 - rang);
    for (let i = 0; i < dansLeRang; i++) meule(c, x + (i - (3 - rang) / 2) * 18, y - rang * 11, 19, 14, pate);
    reste -= dansLeRang;
  }
}

/** Texte clair cerné, pour les gains qui s'envolent. */
export function texteCerne(c: Ctx, texte: string, x: number, y: number, taille: number, couleur = '#fff'): void {
  c.font = `700 ${taille}px "Fredoka Variable", system-ui, sans-serif`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 5;
  c.strokeStyle = ENCRE;
  c.strokeText(texte, x, y);
  c.fillStyle = couleur;
  c.fillText(texte, x, y);
}
