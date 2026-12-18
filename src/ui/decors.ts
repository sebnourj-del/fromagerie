import { boite, cylindre, degrade, ENCRE, forme, ligne, lueur, meule, ombre, ovale, reflet, rond, type Ctx, type Pate } from './dessin.ts';

/**
 * Décors fixes des rangées : dessinés une fois, puis gardés en mémoire.
 * Dimensions en pixels CSS. Elles doivent rester égales à celles de style.css.
 */
export const PUITS = 76;
export const HAUTEUR_SURFACE = 336;
export const HAUTEUR_ETAGE = 176;
/** Hauteur du sol dans chaque rangée. */
export const SOL_SURFACE = 168;
export const SOL_ETAGE = 108;
export const CENTRE_PUITS = PUITS / 2;
/** En dessous, on retire l'objet de droite pour ne pas encombrer la scène. */
const LARGEUR_CONFORT = 350;

interface Ambiance extends Pate {
  mur: [string, string];
  boiserie: [string, string];
  tablier: string;
}

/** Murs en enduit doux et boiseries : seuls les fromages et les tabliers sont très vifs. */
const AMBIANCES: readonly Ambiance[] = [
  { clair: '#fffbee', fonce: '#e6d5b3', trous: '#d8c49c', mur: ['#ffe2ac', '#f7bd78'], boiserie: ['#c9824a', '#9f5c31'], tablier: '#3d9be0' },
  { clair: '#ffd964', fonce: '#ee9f27', trous: '#cf7f14', mur: ['#cfe8cf', '#93c7ad'], boiserie: ['#5f9a86', '#417565'], tablier: '#ff6b52' },
  { clair: '#f3f6ff', fonce: '#bccbe6', trous: '#5d87cf', mur: ['#cfe3f5', '#93b9de'], boiserie: ['#5f83b4', '#42628f'], tablier: '#ffc233' },
  { clair: '#fff8ec', fonce: '#dccdb6', trous: '#94867c', mur: ['#ffd9d2', '#f3a59d'], boiserie: ['#c0655f', '#954642'], tablier: '#62b348' },
  { clair: '#ffc683', fonce: '#e37c33', trous: '#b9591e', mur: ['#e6ebb6', '#b9cb7c'], boiserie: ['#80974a', '#5f7434'], tablier: '#8a62d8' },
  { clair: '#fff0a6', fonce: '#eac247', trous: '#bb931c', mur: ['#ffcfa6', '#ef9463'], boiserie: ['#b0553a', '#863c29'], tablier: '#2fa39b' },
  { clair: '#ffffff', fonce: '#cfdfe0', trous: '#93b7b5', mur: ['#d3f0ee', '#92cfcf'], boiserie: ['#43929a', '#2f6d77'], tablier: '#f58a2c' },
  { clair: '#dcc7a6', fonce: '#93745a', trous: '#5c4532', mur: ['#e9dbf5', '#c3a6de'], boiserie: ['#8767ab', '#654a87'], tablier: '#ffd23f' },
];

export const ambiance = (index: number): Ambiance => AMBIANCES[index % AMBIANCES.length]!;

/** Segment de droite, la brique de base des planches et des poutres. */
function trait(c: Ctx, couleur: string, epaisseur: number, x0: number, y0: number, x1: number, y1: number): void {
  ligne(c, couleur, epaisseur, () => { c.moveTo(x0, y0); c.lineTo(x1, y1); });
}

function aplat(c: Ctx, couleur: string | CanvasGradient, x: number, y: number, l: number, h: number): void {
  c.fillStyle = couleur;
  c.fillRect(x, y, l, h);
}

// ---------- Puits du monte-charge ----------

function decorPuits(c: Ctx, haut: number, bas: number): void {
  aplat(c, cylindre(c, 0, PUITS, '#2d180e', '#5a3520', '#2d180e'), 0, haut, PUITS, bas - haut);
  c.save();
  c.beginPath();
  c.rect(0, haut, PUITS, bas - haut);
  c.clip();
  for (let y = haut; y < bas; y += 44) {
    trait(c, '#6b4128', 4, 12, y, PUITS - 12, y + 44);
    trait(c, '#6b4128', 4, PUITS - 12, y, 12, y + 44);
    aplat(c, '#8a5834', 8, y - 3, PUITS - 16, 6);
  }
  c.restore();
  for (const x of [0, PUITS - 12]) aplat(c, cylindre(c, x, x + 12, '#c98a52', '#e0a468', '#94582f'), x, haut, 12, bas - haut);
  aplat(c, '#2d180e66', 12, haut, 4, bas - haut);
  aplat(c, ENCRE, PUITS - 1, haut, 2, bas - haut);
}

/** Le pignon du chalet, posé au-dessus du puits. */
function pignon(c: Ctx): void {
  forme(c, degrade(c, 18, 70, '#e6ad70', '#bd7a44'), () => {
    c.moveTo(1, 70);
    c.lineTo(1, 56);
    c.lineTo(CENTRE_PUITS, 24);
    c.lineTo(PUITS - 1, 56);
    c.lineTo(PUITS - 1, 70);
    c.closePath();
  });
  const pente = (dy: number) => () => { c.moveTo(-10, 66 + dy); c.lineTo(CENTRE_PUITS, 26 + dy); c.lineTo(PUITS + 8, 66 + dy); };
  ligne(c, ENCRE, 17, pente(0));
  ligne(c, '#d94f3a', 13, pente(0));
  ligne(c, '#ff8566', 4, pente(-4));
  meule(c, CENTRE_PUITS, 67, 26, 18, ambiance(1));
}

// ---------- Surface ----------

function nuage(c: Ctx, x: number, y: number, t: number): void {
  forme(c, '#ffffffe6', () => {
    for (const [dx, dy, r] of [[0, 0, 11], [14, -6, 15], [31, 0, 11]] as const) c.arc(x + dx * t, y + dy * t, r * t, 0, 7);
  }, 0);
}

function montagne(c: Ctx, x: number, base: number, demi: number, h: number, couleur: string): void {
  forme(c, degrade(c, base - h, base, couleur, '#b9dcec'), () => {
    c.moveTo(x - demi, base);
    c.lineTo(x, base - h);
    c.lineTo(x + demi, base);
  }, 0);
  const p = 0.36;
  forme(c, '#ffffff', () => {
    c.moveTo(x, base - h);
    c.lineTo(x + demi * p, base - h * (1 - p));
    c.lineTo(x + demi * 0.16, base - h * 0.72);
    c.lineTo(x, base - h * 0.58);
    c.lineTo(x - demi * 0.18, base - h * 0.72);
    c.lineTo(x - demi * p, base - h * (1 - p));
  }, 0);
}

function sapin(c: Ctx, x: number, y: number, t: number): void {
  boite(c, x - 2 * t, y - 6 * t, 4 * t, 7 * t, 1, '#8a5834', 0);
  for (const [dy, demi] of [[-5, 12], [-14, 10], [-23, 7]] as const) {
    forme(c, degrade(c, y + (dy - 15) * t, y + dy * t, '#58b267', '#2f8052'), () => {
      c.moveTo(x - demi * t, y + dy * t);
      c.lineTo(x, y + (dy - 15) * t);
      c.lineTo(x + demi * t, y + dy * t);
    }, 0);
  }
}

function colline(c: Ctx, x: number, y: number, rx: number, ry: number, haut: string, bas: string): void {
  forme(c, degrade(c, y - ry, y, haut, bas), () => c.ellipse(x, y, rx, ry, 0, Math.PI, 0), 0);
}

function etalDuMarche(c: Ctx, x: number, sol: number): void {
  ombre(c, x, sol + 2, 42);
  for (const dx of [-32, 28]) boite(c, x + dx, sol - 74, 5, 72, 1, '#c98a52', 1.8);
  boite(c, x - 36, sol - 30, 72, 31, 5, degrade(c, sol - 30, sol, '#eab278', '#bd7a44'));
  for (const dy of [-20, -10]) trait(c, '#9a5f3377', 1.4, x - 33, sol + dy, x + 33, sol + dy);
  for (const [i, dx] of [-21, 0, 21].entries()) meule(c, x + dx, sol - 29, 20, 14, ambiance(i));
  for (let i = 0; i < 5; i++) {
    const gauche = x - 42.5 + i * 17;
    const blanc = i % 2 === 1;
    forme(c, degrade(c, sol - 88, sol - 60, blanc ? '#ffffff' : '#ff7a62', blanc ? '#ecdccb' : '#d9402f'), () => {
      c.moveTo(gauche + (2.5 - i) * 1.6, sol - 88);
      c.lineTo(gauche + 17 + (1.5 - i) * 1.6, sol - 88);
      c.lineTo(gauche + 17, sol - 68);
      c.arc(gauche + 8.5, sol - 68, 8.5, 0, Math.PI);
      c.closePath();
    }, 1.8);
  }
}

function sousSol(c: Ctx, l: number, sol: number): void {
  aplat(c, degrade(c, sol, HAUTEUR_SURFACE, '#b87c4c', '#8a5433'), 0, sol, l, HAUTEUR_SURFACE - sol);
  for (let i = 0; i < 16; i++) {
    ovale(c, PUITS + ((i * 67) % (l - PUITS)), sol + 24 + ((i * 43) % 138), 8 + (i % 3) * 4, 5 + (i % 2) * 2, i % 2 ? '#9c6540' : '#c98d5c');
  }
  // Route claire bordée d'herbe
  aplat(c, degrade(c, sol - 4, sol + 11, '#f4dcae', '#d9b27c'), PUITS, sol - 4, l, 15);
  for (let x = PUITS + 4; x < l; x += 9) ovale(c, x, sol + 11, 6, 3.6 + (x % 3), '#63b24a');
}

export function decorSurface(c: Ctx, l: number): void {
  const sol = SOL_SURFACE;
  aplat(c, degrade(c, 0, sol, '#5cc4f5', '#e6f8ff'), 0, 0, l, sol);
  lueur(c, l - 46, 42, 70, 'rgba(255,240,170,.95)');
  rond(c, l - 46, 42, 15, '#fff0a0', 0);
  montagne(c, 112, 140, 70, 70, '#92c1de');
  montagne(c, 292, 140, 84, 80, '#92c1de');
  montagne(c, 196, 140, 92, 104, '#7fb2d6');
  nuage(c, 112, 52, 0.8);
  nuage(c, l - 122, 66, 0.6);
  colline(c, 130, sol, 130, 52, '#a9e077', '#7fc95a');
  colline(c, l - 30, sol, 150, 62, '#97d769', '#6cbc4f');
  for (const [x, y, t] of [[98, 130, 0.9], [118, 126, 0.7], [l - 148, 133, 0.8], [l - 130, 128, 1], [l - 112, 125, 0.7]] as const) sapin(c, x, y, t);
  colline(c, l / 2 + 10, sol + 4, 160, 32, '#8ed25f', '#5fb046');
  for (let i = 0; i < 9; i++) rond(c, PUITS + 18 + ((i * 53) % (l - 190)), 152 + ((i * 7) % 10), 1.9, ['#fff', '#ffe14d', '#ff9fb0'][i % 3]!, 0);
  sousSol(c, l, sol);
  etalDuMarche(c, l - 48, sol);
  decorPuits(c, 66, HAUTEUR_SURFACE);
  pignon(c);
}

// ---------- Objets des étages ----------

function etagere(c: Ctx, x: number, y: number, pate: Pate): void {
  for (const dx of [8, 54]) boite(c, x + dx, y + 5, 5, 9, 1, '#8a5430', 0);
  boite(c, x, y, 66, 6, 2, degrade(c, y, y + 6, '#d89a5f', '#a5673a'), 1.6);
  for (const dx of [12, 33, 54]) meule(c, x + dx, y, 20, 14, pate);
}

function fenetre(c: Ctx, x: number, y: number): void {
  boite(c, x, y, 44, 34, 6, '#a5673a');
  c.save();
  c.beginPath();
  c.roundRect(x + 4, y + 4, 36, 26, 3);
  c.clip();
  aplat(c, degrade(c, y, y + 30, '#7fd2f7', '#e2f7ff'), x, y, 44, 34);
  ovale(c, x + 14, y + 33, 18, 12, '#8ed25f');
  ovale(c, x + 36, y + 34, 16, 10, '#6cbc4f');
  c.restore();
  aplat(c, '#a5673a', x + 20.5, y + 3, 3, 28);
  aplat(c, '#a5673a', x + 3, y + 15, 38, 3);
  boite(c, x - 3, y + 32, 50, 5, 2, '#d89a5f', 1.6);
}

function casseroles(c: Ctx, x: number, y: number): void {
  boite(c, x - 4, y, 56, 4, 2, '#8a5430', 1.4);
  for (const [dx, r] of [[6, 7], [25, 9], [43, 6]] as const) {
    const cx = x + dx;
    trait(c, ENCRE, 3, cx, y + 4, cx, y + 12);
    rond(c, cx, y + 11 + r, r, cylindre(c, cx - r, cx + r, '#ffc08a', '#e07f45', '#b3552a'), 1.6);
    reflet(c, cx - r * 0.35, y + 9 + r * 0.8, r * 0.22, r * 0.35);
  }
}

function tableau(c: Ctx, x: number, y: number): void {
  boite(c, x, y, 46, 33, 4, degrade(c, y, y + 33, '#ffd772', '#d99a2b'));
  boite(c, x + 5, y + 5, 36, 23, 2, '#fff4dd', 1.4);
  forme(c, '#ffc233', () => {
    c.moveTo(x + 11, y + 24);
    c.lineTo(x + 11, y + 18);
    c.lineTo(x + 33, y + 9);
    c.lineTo(x + 36, y + 15);
    c.lineTo(x + 36, y + 24);
    c.closePath();
  }, 1.6);
  for (const [dx, dy] of [[18, 20], [27, 17], [31, 21]] as const) rond(c, x + dx, y + dy, 1.7, '#d98714', 0);
}

function herbes(c: Ctx, x: number, y: number): void {
  ligne(c, '#8a5430', 2, () => { c.moveTo(x - 4, y); c.quadraticCurveTo(x + 24, y + 9, x + 52, y); });
  for (const [i, couleur] of ['#6fae4c', '#b59bd8', '#8bbf5a', '#e7a24e'].entries()) {
    const cx = x + 4 + i * 14;
    for (const a of [-5, 0, 5]) trait(c, couleur, 4, cx, y + 8, cx + a, y + 26 - Math.abs(a));
    boite(c, cx - 3, y + 7, 6, 4, 1, '#d9402f', 0);
  }
}

function tonneau(c: Ctx, x: number, sol: number): void {
  ombre(c, x, sol, 18);
  forme(c, cylindre(c, x - 16, x + 16, '#c27f48', '#e8ae72', '#98592f'), () => {
    c.moveTo(x - 12, sol - 36);
    c.quadraticCurveTo(x - 19, sol - 18, x - 12, sol);
    c.lineTo(x + 12, sol);
    c.quadraticCurveTo(x + 19, sol - 18, x + 12, sol - 36);
    c.closePath();
  });
  for (const dy of [-29, -11]) boite(c, x - 15.5, sol + dy, 31, 4, 1, '#8f8a88', 1.3);
  ovale(c, x, sol - 36, 12, 3, '#d89a5f', 1.6);
}

function bidon(c: Ctx, x: number, sol: number): void {
  ombre(c, x, sol, 15);
  const metal = cylindre(c, x - 13, x + 13, '#c3d3dc', '#ffffff', '#94aab8');
  forme(c, metal, () => {
    c.moveTo(x - 13, sol);
    c.lineTo(x - 13, sol - 22);
    c.quadraticCurveTo(x - 12, sol - 29, x - 7, sol - 31);
    c.lineTo(x + 7, sol - 31);
    c.quadraticCurveTo(x + 12, sol - 29, x + 13, sol - 22);
    c.lineTo(x + 13, sol);
    c.closePath();
  });
  boite(c, x - 9, sol - 37, 18, 7, 3, metal, 1.8);
  boite(c, x - 12, sol - 16, 24, 6, 0, '#4ba3df', 0);
}

function lanterne(c: Ctx, x: number): void {
  lueur(c, x, 30, 92, 'rgba(255,236,160,.8)');
  trait(c, ENCRE, 2, x, 8, x, 14);
  boite(c, x - 6, 20, 12, 12, 4, '#fff2b0', 1.6);
  forme(c, '#c9743c', () => { c.moveTo(x - 9, 21); c.lineTo(x, 13); c.lineTo(x + 9, 21); c.closePath(); }, 1.6);
}

const OBJETS_MURAUX = [fenetre, casseroles, tableau, herbes] as const;

// ---------- Étages ----------

function murs(c: Ctx, l: number, { mur, boiserie }: Ambiance): void {
  aplat(c, degrade(c, 0, SOL_ETAGE, mur[0], mur[1]), 0, 0, l, SOL_ETAGE);
  aplat(c, degrade(c, 78, SOL_ETAGE, boiserie[0], boiserie[1]), 0, 80, l, SOL_ETAGE - 80);
  for (let x = PUITS + 18; x < l; x += 22) trait(c, '#3d190433', 1.5, x, 84, x, SOL_ETAGE);
  aplat(c, boiserie[0], PUITS, 77, l, 5);
  aplat(c, '#ffffff66', PUITS, 77, l, 1.5);
}

/** Plancher vu légèrement de dessus, puis le panneau de bois qui porte les boutons. */
function plancher(c: Ctx, l: number): void {
  aplat(c, degrade(c, SOL_ETAGE - 7, SOL_ETAGE + 6, '#c98a52', '#e9b57c'), PUITS, SOL_ETAGE - 7, l, 13);
  aplat(c, degrade(c, SOL_ETAGE + 6, HAUTEUR_ETAGE, '#7c4a2b', '#5a331d'), PUITS, SOL_ETAGE + 6, l, HAUTEUR_ETAGE);
  aplat(c, '#3d1904aa', PUITS, SOL_ETAGE + 5, l, 2);
  for (const y of [132, 154]) aplat(c, '#3d190433', PUITS, y, l, 1.5);
}

export function decorEtage(c: Ctx, l: number, index: number): void {
  const a = ambiance(index);
  murs(c, l, a);
  lanterne(c, l - 92);
  OBJETS_MURAUX[index % OBJETS_MURAUX.length]!(c, PUITS + 26, 42);
  etagere(c, l - 72, 50, a);
  plancher(c, l);
  if (l >= LARGEUR_CONFORT) (index % 2 ? tonneau : bidon)(c, l - 24, SOL_ETAGE + 1);
  // Poutre du plafond et son ombre portée
  aplat(c, degrade(c, 9, 20, '#3d190455', '#3d190400'), PUITS, 9, l, 11);
  boite(c, PUITS - 2, -4, l - PUITS + 8, 13, 0, degrade(c, 0, 9, '#c98a52', '#94582f'), 1.6);
  decorPuits(c, 0, HAUTEUR_ETAGE);
}
