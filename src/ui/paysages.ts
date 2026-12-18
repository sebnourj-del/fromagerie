import { REGLES_REGIONS, type IdRegion } from '../config/regions.ts';
import type { Etat } from '../core/etat.ts';
import { bonusNeige, maree } from '../core/regles.ts';
import { aplat, boite, cylindre, degrade, ENCRE, forme, ligne, lueur, ovale, rond, trait, type Ctx } from './dessin.ts';

/** Ce qui change d'une région à l'autre : l'extérieur, le sous-sol, la lumière et les objets des ateliers. */
export interface Paysage {
  /** Ce que la règle de la région anime dehors, derrière la camionnette. */
  anime?: (c: Ctx, etat: Etat, l: number, sol: number, temps: number) => void;
  /** Ciel et arrière-plan, jusqu'à la ligne de sol. */
  fond: (c: Ctx, l: number, sol: number) => void;
  terre: [string, string];
  cailloux: [string, string];
  route: [string, string];
  bordure: string;
  /** Voile de couleur posé sur les murs des ateliers. */
  voile: string;
  /** Panneau qui porte les boutons, sous chaque atelier. */
  panneau: [string, string];
  /** Vue par la fenêtre, dans un cadre de 44 × 34. */
  vue: (c: Ctx, x: number, y: number) => void;
  /** Objet accroché au mur un atelier sur quatre (environ 46 × 34). */
  objet: (c: Ctx, x: number, y: number) => void;
}

// ---------- Éléments partagés ----------

function nuage(c: Ctx, x: number, y: number, t: number, couleur = '#ffffffe6'): void {
  forme(c, couleur, () => {
    for (const [dx, dy, r] of [[0, 0, 11], [14, -6, 15], [31, 0, 11]] as const) c.arc(x + dx * t, y + dy * t, r * t, 0, 7);
  }, 0);
}

function montagne(c: Ctx, x: number, base: number, demi: number, h: number, couleur: string, pied = '#b9dcec'): void {
  forme(c, degrade(c, base - h, base, couleur, pied), () => {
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

function sapin(c: Ctx, x: number, y: number, t: number, enneige = false): void {
  boite(c, x - 2 * t, y - 6 * t, 4 * t, 7 * t, 1, '#8a5834', 0);
  for (const [dy, demi] of [[-5, 12], [-14, 10], [-23, 7]] as const) {
    const pointe = y + (dy - 15) * t;
    forme(c, degrade(c, pointe, y + dy * t, enneige ? '#4f9d86' : '#58b267', enneige ? '#2c6f69' : '#2f8052'), () => {
      c.moveTo(x - demi * t, y + dy * t);
      c.lineTo(x, pointe);
      c.lineTo(x + demi * t, y + dy * t);
    }, 0);
    if (!enneige) continue;
    forme(c, '#ffffff', () => {
      c.moveTo(x - demi * 0.5 * t, y + (dy - 7) * t);
      c.lineTo(x, pointe);
      c.lineTo(x + demi * 0.5 * t, y + (dy - 7) * t);
      c.lineTo(x, y + (dy - 5) * t);
    }, 0);
  }
}

function colline(c: Ctx, x: number, y: number, rx: number, ry: number, haut: string, bas: string): void {
  forme(c, degrade(c, y - ry, y, haut, bas), () => c.ellipse(x, y, rx, ry, 0, Math.PI, 0), 0);
}

/** Cône tronqué au cratère rougeoyant, avec deux coulées. */
function volcan(c: Ctx, x: number, base: number, demi: number, h: number): void {
  const haut = base - h;
  const bouche = demi * 0.24;
  lueur(c, x, haut, h * 0.8, 'rgba(255,190,80,.9)');
  forme(c, degrade(c, haut, base, '#8a4038', '#4c2430'), () => {
    c.moveTo(x - demi, base);
    c.quadraticCurveTo(x - demi * 0.4, base - h * 0.25, x - bouche, haut);
    c.lineTo(x + bouche, haut);
    c.quadraticCurveTo(x + demi * 0.4, base - h * 0.25, x + demi, base);
  }, 0);
  const lave = degrade(c, haut, base, '#ffd75a', '#ff5a2e');
  for (const [dx, fin, epais] of [[-0.1, 0.62, 0.09], [0.12, 0.42, 0.07]] as const) {
    forme(c, lave, () => {
      c.moveTo(x + dx * demi - epais * demi, haut);
      c.quadraticCurveTo(x + dx * demi * 2.4, haut + h * fin * 0.6, x + dx * demi * 1.6, haut + h * fin);
      c.quadraticCurveTo(x + dx * demi * 2.4 + epais * demi * 2, haut + h * fin * 0.5, x + dx * demi + epais * demi, haut);
    }, 0);
  }
  ovale(c, x, haut, bouche, h * 0.045, '#ffe27a');
}

function etoiles(c: Ctx, l: number, h: number, nombre: number): void {
  for (let i = 0; i < nombre; i++) rond(c, (i * 89 + 21) % l, (i * 47 + 13) % h, i % 4 === 0 ? 1.6 : 0.9, '#fff7d6', 0);
}

function terre(c: Ctx, x: number, y: number, r: number): void {
  lueur(c, x, y, r * 2.2, 'rgba(120,200,255,.55)');
  rond(c, x, y, r, '#4aa8e8', 0);
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.clip();
  for (const [dx, dy, rx, ry] of [[-0.4, -0.35, 0.5, 0.35], [0.45, 0.2, 0.4, 0.5], [-0.35, 0.65, 0.35, 0.25]] as const) ovale(c, x + dx * r, y + dy * r, rx * r, ry * r, '#7ccf6a');
  ovale(c, x + r * 0.1, y - r * 0.05, r * 0.6, r * 0.1, '#ffffffcc');
  c.restore();
}

function voilier(c: Ctx, x: number, y: number, t: number): void {
  forme(c, '#fffaf0', () => { c.moveTo(x + t, y - 26 * t); c.lineTo(x + t, y - 5 * t); c.lineTo(x + 15 * t, y - 5 * t); }, 0);
  forme(c, '#ff7a62', () => { c.moveTo(x - t, y - 22 * t); c.lineTo(x - t, y - 5 * t); c.lineTo(x - 11 * t, y - 5 * t); }, 0);
  forme(c, '#a5673a', () => { c.moveTo(x - 14 * t, y - 4 * t); c.lineTo(x + 16 * t, y - 4 * t); c.lineTo(x + 10 * t, y + 2 * t); c.lineTo(x - 9 * t, y + 2 * t); }, 0);
}

function phare(c: Ctx, x: number, sol: number): void {
  forme(c, '#fffaf0', () => { c.moveTo(x - 10, sol); c.lineTo(x - 6, sol - 60); c.lineTo(x + 6, sol - 60); c.lineTo(x + 10, sol); c.closePath(); }, 1.8);
  for (const [dy, d] of [[-50, 6.8], [-24, 8.6]] as const) boite(c, x - d, sol + dy, d * 2, 11, 0, '#e8513f', 0);
  lueur(c, x, sol - 67, 30, 'rgba(255,240,160,.95)');
  boite(c, x - 5, sol - 72, 10, 12, 2, '#fff2b0', 1.6);
  forme(c, '#e8513f', () => { c.moveTo(x - 8, sol - 72); c.lineTo(x, sol - 81); c.lineTo(x + 8, sol - 72); c.closePath(); }, 1.6);
}

// ---------- Extérieurs ----------

function fondVallon(c: Ctx, l: number, sol: number): void {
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
  for (let i = 0; i < 9; i++) rond(c, 94 + ((i * 53) % (l - 190)), 152 + ((i * 7) % 10), 1.9, ['#fff', '#ffe14d', '#ff9fb0'][i % 3]!, 0);
}

function fondMontagne(c: Ctx, l: number, sol: number): void {
  aplat(c, degrade(c, 0, sol, '#7fb4ea', '#f2f7ff'), 0, 0, l, sol);
  montagne(c, l - 40, 158, 130, 136, '#8fa9d8', '#dfe9fb');
  montagne(c, 116, 158, 110, 118, '#8fa9d8', '#dfe9fb');
  montagne(c, l / 2 + 22, 160, 90, 96, '#6f8ec9', '#d3e0f7');
  nuage(c, 130, 70, 0.7);
  nuage(c, l - 150, 46, 0.9);
  colline(c, 120, sol, 140, 40, '#ffffff', '#dbe9fa');
  colline(c, l - 40, sol, 160, 50, '#ffffff', '#d3e3f8');
  for (const [x, y, t] of [[100, 138, 1.1], [124, 142, 0.8], [l - 158, 144, 0.9], [l - 136, 136, 1.2], [l - 112, 134, 0.8]] as const) sapin(c, x, y, t, true);
  colline(c, l / 2, sol + 6, 170, 28, '#ffffff', '#e4eefc');
  for (let i = 0; i < 22; i++) rond(c, 80 + ((i * 71) % (l - 80)), (i * 37) % 150, 1.4 + (i % 3) * 0.5, '#ffffffd9', 0);
}

function fondMer(c: Ctx, l: number, sol: number): void {
  aplat(c, degrade(c, 0, 108, '#4cc3f0', '#dff7fb'), 0, 0, l, 108);
  lueur(c, 170, 40, 64, 'rgba(255,244,180,.95)');
  rond(c, 170, 40, 14, '#fff2a8', 0);
  nuage(c, 104, 60, 0.6);
  nuage(c, l - 124, 40, 0.8);
  aplat(c, degrade(c, 104, sol, '#2f9ed6', '#63d5d8'), 0, 104, l, sol - 104);
  for (let i = 0; i < 12; i++) trait(c, '#ffffff88', 1.6, 84 + ((i * 61) % (l - 100)), 112 + (i % 5) * 7, 96 + ((i * 61) % (l - 100)), 112 + (i % 5) * 7);
  voilier(c, l / 2 + 18, 120, 1);
  voilier(c, 112, 112, 0.6);
  for (const [x, y] of [[214, 70], [232, 62]] as const) ligne(c, '#ffffff', 2, () => { c.moveTo(x - 7, y - 3); c.quadraticCurveTo(x - 3, y - 6, x, y); c.quadraticCurveTo(x + 3, y - 6, x + 7, y - 3); });
  colline(c, l / 2 - 10, sol + 8, 190, 28, '#ffe9b3', '#f2cf8a');
  colline(c, l - 112, sol, 34, 20, '#b7a08c', '#8f7a6a');
  phare(c, l - 112, sol - 16);
}

function fondVolcan(c: Ctx, l: number, sol: number): void {
  aplat(c, degrade(c, 0, sol, '#5a2a5c', '#ff9c5a'), 0, 0, l, sol);
  volcan(c, l / 2 + 12, sol - 6, 118, 112);
  for (const [dx, y, t] of [[0, 38, 0.8], [26, 24, 1.1], [64, 30, 0.8]] as const) nuage(c, l / 2 - 6 + dx, y, t, '#7c4a66d9');
  colline(c, 110, sol, 90, 44, '#6b3438', '#4a2430');
  colline(c, l - 20, sol, 130, 54, '#6b3438', '#4a2430');
  colline(c, l / 2 + 10, sol + 6, 170, 26, '#7a3c38', '#55292f');
  for (const [x, y, e] of [[104, 150, 12], [160, 156, 9], [l - 140, 152, 12]] as const) {
    ligne(c, '#ff6a33', 4, () => { c.moveTo(x, y); c.lineTo(x + e, y + 4); c.lineTo(x + e * 2, y); });
    ligne(c, '#ffd75a', 1.6, () => { c.moveTo(x, y); c.lineTo(x + e, y + 4); c.lineTo(x + e * 2, y); });
  }
  for (let i = 0; i < 14; i++) rond(c, 90 + ((i * 67) % (l - 110)), 20 + ((i * 41) % 120), 1.5, '#ffcf6b', 0);
}

function fondLune(c: Ctx, l: number, sol: number): void {
  aplat(c, degrade(c, 0, sol, '#181238', '#4a3a94'), 0, 0, l, sol);
  etoiles(c, l, 140, 46);
  terre(c, l / 2 + 6, 62, 25);
  colline(c, 120, sol, 130, 44, '#ffe79a', '#e6b84e');
  colline(c, l - 30, sol, 150, 56, '#ffe08a', '#dca940');
  colline(c, l / 2 + 10, sol + 6, 170, 30, '#ffeaa6', '#efc55e');
  for (const [x, y, r] of [[110, 148, 9], [150, 154, 6], [l / 2 + 22, 152, 10], [l - 132, 140, 8], [l - 100, 128, 5]] as const) {
    ovale(c, x, y, r, r * 0.42, '#c98f2e');
    ovale(c, x, y + r * 0.1, r * 0.82, r * 0.28, '#b07a22');
  }
}

// ---------- Règles animées ----------

/** La boule de neige grossit à côté de la route. */
function animerNeige(c: Ctx, etat: Etat, _l: number, sol: number): void {
  const part = bonusNeige(etat) / REGLES_REGIONS.montagne.max;
  if (part === 0) return;
  const r = 4 + 13 * Math.sqrt(part);
  const x = 130;
  rond(c, x, sol - 2 - r, r, degrade(c, sol - 2 - 2 * r, sol - 2, '#ffffff', '#c3d8f3'), 1.6);
  ovale(c, x - r * 0.3, sol - 2 - r * 1.35, r * 0.28, r * 0.2, '#ffffff');
}

/** À marée haute, la mer recouvre la plage. Elle monte et descend en trois secondes. */
function animerMaree(c: Ctx, etat: Etat, l: number, sol: number, temps: number): void {
  const { haute, depuis, reste } = maree(etat);
  const niveau = haute ? Math.min(1, depuis / 3, reste / 3) : 0;
  if (niveau <= 0) return;
  const gauche = 78;
  const droite = l - 92;
  forme(c, degrade(c, sol - 24, sol - 2, '#56cbd8e6', '#8fe3dce6'), () => {
    c.moveTo(gauche, sol - 3);
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const vague = Math.sin(u * 16 + temps * 2.4) * 1.6;
      c.lineTo(gauche + (droite - gauche) * u, sol - 3 - niveau * Math.sqrt(Math.sin(u * Math.PI)) * (19 + vague));
    }
    c.lineTo(droite, sol - 3);
  }, 0);
}

/** Pendant l'éruption, des braises jaillissent du cratère. */
function animerEruption(c: Ctx, etat: Etat, l: number, sol: number, temps: number): void {
  if (etat.eruption <= 0) return;
  const x = l / 2 + 12;
  const y = sol - 118;
  lueur(c, x, y, 66 + Math.sin(temps * 9) * 8, 'rgba(255,170,60,.85)');
  for (let i = 0; i < 12; i++) {
    const vie = (temps * 0.9 + i / 12) % 1;
    const cote = ((i * 7) % 12) / 6 - 0.92;
    rond(c, x + cote * vie * 78, y - 150 * vie * (0.95 - vie), 4.5 - vie * 2.5, i % 3 === 0 ? '#ffe27a' : '#ff7a35', 0);
  }
}

// ---------- Vues par la fenêtre ----------

const vueVallon = (c: Ctx, x: number, y: number): void => {
  aplat(c, degrade(c, y, y + 30, '#7fd2f7', '#e2f7ff'), x, y, 44, 34);
  ovale(c, x + 14, y + 33, 18, 12, '#8ed25f');
  ovale(c, x + 36, y + 34, 16, 10, '#6cbc4f');
};
const vueMontagne = (c: Ctx, x: number, y: number): void => {
  aplat(c, degrade(c, y, y + 30, '#8fc0f0', '#f2f7ff'), x, y, 44, 34);
  montagne(c, x + 14, y + 32, 16, 22, '#7f9bd2');
  montagne(c, x + 33, y + 32, 14, 17, '#9db3de');
};
const vueMer = (c: Ctx, x: number, y: number): void => {
  aplat(c, degrade(c, y, y + 18, '#7fd9f7', '#e8fbff'), x, y, 44, 20);
  aplat(c, degrade(c, y + 18, y + 34, '#2f9ed6', '#63d5d8'), x, y + 18, 44, 16);
  voilier(c, x + 13, y + 23, 0.5);
};
const vueVolcan = (c: Ctx, x: number, y: number): void => {
  aplat(c, degrade(c, y, y + 34, '#7a3560', '#ffa35e'), x, y, 44, 34);
  volcan(c, x + 22, y + 33, 20, 20);
};
const vueLune = (c: Ctx, x: number, y: number): void => {
  aplat(c, degrade(c, y, y + 34, '#181238', '#4a3a94'), x, y, 44, 34);
  for (let i = 0; i < 9; i++) rond(c, x + 5 + ((i * 17) % 34), y + 5 + ((i * 11) % 22), 0.9, '#fff7d6', 0);
  terre(c, x + 31, y + 12, 6);
};

// ---------- Objets accrochés ----------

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

function cloches(c: Ctx, x: number, y: number): void {
  boite(c, x - 2, y, 50, 4, 2, '#8a5430', 1.4);
  for (const [dx, t] of [[10, 0.85], [34, 1.1]] as const) {
    const cx = x + dx;
    boite(c, cx - 5 * t, y + 4, 10 * t, 7, 2, '#d9402f', 1.4);
    rond(c, cx, y + 10 + 20 * t, 2.6 * t, '#8a5430', 1.4);
    forme(c, cylindre(c, cx - 10 * t, cx + 10 * t, '#ffd860', '#fff0b0', '#d99a2b'), () => {
      c.moveTo(cx - 6 * t, y + 10);
      c.lineTo(cx + 6 * t, y + 10);
      c.lineTo(cx + 10 * t, y + 10 + 19 * t);
      c.lineTo(cx - 10 * t, y + 10 + 19 * t);
      c.closePath();
    }, 1.6);
  }
}

function bouee(c: Ctx, x: number, y: number): void {
  const cx = x + 22;
  const cy = y + 17;
  ligne(c, ENCRE, 13, () => c.arc(cx, cy, 11, 0, 7));
  ligne(c, '#fffaf0', 9.5, () => c.arc(cx, cy, 11, 0, 7));
  c.lineCap = 'butt';
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(cx, cy, 11, (i * Math.PI) / 2 + 0.4, (i * Math.PI) / 2 + 1.17);
    c.lineWidth = 9.5;
    c.strokeStyle = '#e8513f';
    c.stroke();
  }
}

function lampeDeLave(c: Ctx, x: number, y: number): void {
  boite(c, x - 2, y + 31, 50, 4, 2, '#8a5430', 1.4);
  for (const [dx, teinte] of [[11, '#ff6a33'], [33, '#ffb52e']] as const) {
    const cx = x + dx;
    lueur(c, cx, y + 16, 24, 'rgba(255,180,80,.7)');
    boite(c, cx - 6, y + 1, 12, 26, 5, '#ffe6bd', 1.6);
    ovale(c, cx, y + 21, 4, 4.5, teinte);
    ovale(c, cx + 1, y + 10, 2.6, 3.2, teinte);
    boite(c, cx - 7, y + 25, 14, 6, 2, '#8f8a88', 1.6);
  }
}

function affiche(c: Ctx, x: number, y: number): void {
  boite(c, x + 3, y, 40, 35, 3, '#2a2158');
  etoilesDansAffiche(c, x + 3, y);
  forme(c, '#ff7a33', () => { c.moveTo(x + 19, y + 27); c.lineTo(x + 23, y + 34); c.lineTo(x + 27, y + 27); }, 0);
  forme(c, '#e8513f', () => { c.moveTo(x + 14, y + 28); c.lineTo(x + 23, y + 17); c.lineTo(x + 32, y + 28); c.closePath(); }, 1.3);
  forme(c, '#ffd54a', () => { c.moveTo(x + 18, y + 27); c.quadraticCurveTo(x + 16, y + 11, x + 23, y + 4); c.quadraticCurveTo(x + 30, y + 11, x + 28, y + 27); c.closePath(); }, 1.5);
  rond(c, x + 23, y + 15, 3, '#c8f1ff', 1.3);
}

function etoilesDansAffiche(c: Ctx, x: number, y: number): void {
  for (const [dx, dy] of [[6, 8], [33, 10], [9, 22], [34, 25], [30, 4]] as const) rond(c, x + dx, y + dy, 1, '#fff7d6', 0);
}

export const PAYSAGES: Record<IdRegion, Paysage> = {
  vallon: {
    fond: fondVallon, vue: vueVallon, objet: tableau, voile: '#ffffff00',
    terre: ['#b87c4c', '#8a5433'], cailloux: ['#c98d5c', '#9c6540'], route: ['#f4dcae', '#d9b27c'], bordure: '#63b24a',
    panneau: ['#7c4a2b', '#5a331d'],
  },
  montagne: {
    fond: fondMontagne, anime: animerNeige, vue: vueMontagne, objet: cloches, voile: '#dcecff59',
    terre: ['#8d94ad', '#5f6785'], cailloux: ['#a5acc4', '#767e9a'], route: ['#e9eef8', '#c3cfe6'], bordure: '#ffffff',
    panneau: ['#5c5f7d', '#41435f'],
  },
  mer: {
    fond: fondMer, anime: animerMaree, vue: vueMer, objet: bouee, voile: '#5fcbe04d',
    terre: ['#e3bd7c', '#b98850'], cailloux: ['#f2d59c', '#cc9f62'], route: ['#fff0c8', '#e8c88e'], bordure: '#f7dfa4',
    panneau: ['#2f6b7c', '#214c5b'],
  },
  volcan: {
    fond: fondVolcan, anime: animerEruption, vue: vueVolcan, objet: lampeDeLave, voile: '#ff6a334d',
    terre: ['#63323a', '#3c1d28'], cailloux: ['#7d4242', '#e0592e'], route: ['#a0685c', '#75433f'], bordure: '#8a3f3a',
    panneau: ['#602d2c', '#41191d'],
  },
  lune: {
    fond: fondLune, vue: vueLune, objet: affiche, voile: '#5a49b866',
    terre: ['#f2cb66', '#c08a34'], cailloux: ['#d9a544', '#a97628'], route: ['#fff0b8', '#e6bf62'], bordure: '#ffe79a',
    panneau: ['#4a3d88', '#312764'],
  },
};
