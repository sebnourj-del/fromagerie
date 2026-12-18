/** Le portrait et le petit mot de chaque fromage de la collection, dans l'ordre des ateliers. */

/** Formes de base, dans un carré de 32. `c` : couleur claire, `f` : couleur foncée. */
const FORMES = {
  meule: (c: string, f: string) => `<path d="M3 13v8q0 6 13 6t13-6v-8z" fill="${f}"/><ellipse cx="16" cy="13" rx="13" ry="6.500" fill="${c}"/>`,
  part: (c: string, f: string) => `<path d="M3 15 23 6q6 3 6 9z" fill="${c}"/><path d="M3 15h26v11H3z" fill="${f}"/>`,
  boule: (c: string, f: string) => `<circle cx="16" cy="17" r="12" fill="${f}"/><path d="M6 15a10.500 10.500 0 0 1 19-4q-3 8-12 8-5 0-7-4z" fill="${c}" stroke="none"/>`,
  carre: (c: string, f: string) => `<path d="m4 12 12-6 12 6-12 6z" fill="${c}"/><path d="m4 12 12 6v10L4 22zM28 12l-12 6v10l12-6z" fill="${f}"/>`,
  coeur: (c: string, f: string) => `<path d="M16 28Q3 20 3 12q0-7 6.500-7Q14 5 16 9q2-4 6.500-4Q29 5 29 12q0 8-13 16z" fill="${f}"/><path d="M16 22Q7 17 7 12q0-3.500 3-3.500T16 14q3-5.500 6-5.500t3 3.500q0 5-9 10z" fill="${c}" stroke="none"/>`,
  buche: (c: string, f: string) => `<path d="M9 9h16q4 2 4 7.500T25 24H9z" fill="${f}"/><ellipse cx="9" cy="16.500" rx="5.500" ry="7.500" fill="${c}"/>`,
  pot: (c: string, f: string) => `<path d="M5 13h22l-3 15H8z" fill="${f}"/><path d="M4 13q0-5 5-5 2-5 7-5t7 5q5 0 5 5 0 2-12 2T4 13z" fill="${c}"/>`,
  pyramide: (c: string, f: string) => `<path d="M11 7h10l8 20H3z" fill="${f}"/><path d="M11 7h7l-4 20H3z" fill="${c}"/>`,
};

/** Petits détails posés sur la forme. */
const trous = (couleur: string, ...liste: [number, number, number][]) =>
  `<g fill="${couleur}" stroke="none">${liste.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
const traits = (couleur: string, d: string, epaisseur = 1.8) =>
  `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${epaisseur}" stroke-linecap="round"/>`;
const etoile = (x: number, y: number, couleur: string) =>
  `<path transform="translate(${x} ${y})" d="m0-4 1.200 2.800L4-1 1.800.8 2.500 4 0 2.200-2.500 4l.7-3.200L-4-1l2.800-.2z" fill="${couleur}" stroke="none"/>`;
const yeux = (x: number, y: number) =>
  `<g fill="#4b2613" stroke="none"><circle cx="${x - 3}" cy="${y}" r="1.300"/><circle cx="${x + 3}" cy="${y}" r="1.300"/></g><path d="M${x - 2} ${y + 3}q2 2 4 0" fill="none" stroke-width="1.300"/>`;

interface Fromage {
  forme: keyof typeof FORMES;
  clair: string;
  fonce: string;
  details: string;
  mot: string;
}

const FROMAGES: readonly Fromage[] = [
  { forme: 'pot', clair: '#ffffff', fonce: '#8fc9ee', details: traits('#cfe0ea', 'M11 9q5 3 10-1'), mot: 'Né ce matin. Il ne sait encore rien de la vie.' },
  { forme: 'meule', clair: '#ffd964', fonce: '#c98a4b', details: traits('#a66a30', 'M6 20v4M13 22v5M20 22v5M26 20v4'), mot: 'Elle a grandi dans le noir et n’en fait pas toute une histoire.' },
  { forme: 'part', clair: '#f3f6ff', fonce: '#d5e0f5', details: trous('#5d87cf', [9, 19, 1.8], [15, 22, 2.2], [21, 18, 1.7], [25, 22.5, 1.6], [20, 11, 1.5]), mot: 'Il pique, mais c’est sa façon de dire bonjour.' },
  { forme: 'buche', clair: '#fffaf0', fonce: '#e2dccf', details: traits('#94867c', 'M15 12h9M16 17h10M15 21h8', 1.4), mot: 'On lui a dit d’aller à gauche. Il est allé à droite.' },
  { forme: 'meule', clair: '#ffc683', fonce: '#e37c33', details: trous('#b9591e', [9, 22, 1.8], [18, 23, 2.4], [25, 20, 1.5]) + traits('#fff0d8', 'M9 12q6-4 12-1'), mot: 'Il a fallu élargir la porte. Puis le mur.' },
  { forme: 'pot', clair: '#ffe27a', fonce: '#d9402f', details: '<path d="M8 14q0 6 2 6t2-5 3 0 2 7 3-7" fill="#ffd54a" stroke-width="1.500"/>' + traits('#fff6cf', 'M10 9q3 2 5 0'), mot: 'Commencée un mardi. Personne ne se souvient lequel.' },
  { forme: 'meule', clair: '#ffffff', fonce: '#e9e2d2', details: trous('#ff9fb4', [11, 12, 1.7], [16, 10, 1.7], [21, 13, 1.7], [15, 15, 1.5]), mot: 'À arroser deux fois par semaine, avec des compliments.' },
  { forme: 'pot', clair: '#ff9c42', fonce: '#6b3a44', details: traits('#ffe14d', 'M11 10q5 3 11-1') + traits('#ff6a33', 'M12 16l2 4-2 4M20 16l-2 3 2 4'), mot: 'Laisse refroidir. Encore. Encore un peu.' },
  { forme: 'part', clair: '#ffdf7e', fonce: '#f2a63b', details: traits('#fff', 'M6 20h7M5 23h5') + trous('#cf7f14', [17, 21, 1.8], [23, 19, 2]), mot: 'De zéro à fondue en 2,4 secondes.' },
  { forme: 'boule', clair: '#fffaf0', fonce: '#e4d6ec', details: '<path d="M11 18q1.500 1.500 3 0M18 18q1.500 1.500 3 0" fill="none" stroke-width="1.400"/>' + traits('#8767ab', 'M25 3h4l-4 4h4', 1.5), mot: 'Elle compte les bergers pour s’endormir.' },
  { forme: 'boule', clair: '#fffdf2', fonce: '#f1e2b8', details: traits('#e0c98e', 'M8 21q8 6 16 0M10 24q6 4 12 0', 1.5), mot: 'Elle filait déjà ce matin. On la cherche encore.' },
  { forme: 'buche', clair: '#e9b97c', fonce: '#8a5330', details: traits('#b3a89e', 'M14 6q-2-2 0-4M20 6q-2-2 0-4'), mot: 'Il dit qu’il a arrêté. Son odeur dit le contraire.' },
  { forme: 'boule', clair: '#ffc97a', fonce: '#f08a3a', details: trous('#c9601c', [20, 21, 2.3], [13, 23, 1.5], [22, 14, 1.5]), mot: 'Ronde, orange, et visible depuis le potager.' },
  { forme: 'carre', clair: '#ffd98a', fonce: '#d98f3d', details: traits('#a8641f', 'M8 17l4 2M20 20l4-2M8 22l4 2M20 25l4-2'), mot: 'Quatre coins, quatre fois plus de croûte.' },
  { forme: 'boule', clair: '#ffffff', fonce: '#cfe2f3', details: yeux(16, 17), mot: 'Ne la lance pas. Enfin, pas trop fort.' },
  { forme: 'part', clair: '#6b5648', fonce: '#f3e3c0', details: trous('#3b2a20', [8, 20, 1.5], [14, 23, 1.7], [19, 19, 1.4], [25, 22, 1.8]), mot: 'Trouvée par un cochon qui a demandé sa part.' },
  { forme: 'pyramide', clair: '#b9b4ae', fonce: '#8b8680', details: traits('#fff', 'M13 15q0-3 3-3t3 3q0 2-3 3v1.500') + trous('#fff', [16, 23, 1.2]), mot: 'Personne ne connaît la recette. Pas même lui.' },
  { forme: 'part', clair: '#ffe27a', fonce: '#ffc933', details: trous('#d98f14', [9, 20, 2.5], [17, 22.5, 2.2], [24, 19, 2.8], [21, 10.5, 1.8]), mot: 'Vendu au poids. Les trous sont offerts.' },
  { forme: 'meule', clair: '#fff8ea', fonce: '#f4e6c8', details: '<ellipse cx="16" cy="13" rx="9" ry="4" fill="#d9b982" stroke-dasharray="2.500 2.500" stroke-width="1.500"/>', mot: 'Léger, aérien, introuvable dans le frigo.' },
  { forme: 'meule', clair: '#e0b25a', fonce: '#96602c', details: '<path d="M10 23q3-3 6 0 3-3 6 0-3 3-6 1-3 2-6-1z" fill="#fff" stroke-width="1.200"/>', mot: 'Il a connu ta grand-mère. Elle courait vite.' },
  { forme: 'pot', clair: '#fffdf2', fonce: '#7a4fc0', details: '<path d="m11 10-1-7 4 3 2-4 2 4 4-3-1 7z" fill="#ffc933" stroke-width="1.500"/>', mot: 'Se mange le petit doigt levé.' },
  { forme: 'boule', clair: '#ffffff', fonce: '#e3dcf3', details: traits('#b79be0', 'M27 3v5M24.500 5.500h5', 1.6) + trous('#d8ccf0', [20, 22, 2.2]), mot: 'Une huître l’a prise pour sa fille.' },
  { forme: 'carre', clair: '#e8fbff', fonce: '#86cbe6', details: traits('#fff', 'M10 18v6M22 18v6M7 20l6 2M19 22l6-2', 1.6), mot: 'La seule cave qui se visite avec une écharpe.' },
  { forme: 'meule', clair: '#ffe98a', fonce: '#e0a012', details: etoile(16, 13, '#fff') + traits('#fff3b8', 'M6 19v4M10 21v4', 2), mot: 'Vaut son poids en or. On a vérifié, deux fois.' },
  { forme: 'part', clair: '#ffb3c7', fonce: '#ef7fa0', details: '<path d="M13 23v-6l7-1v6" fill="none" stroke-width="1.800"/><circle cx="11.500" cy="23" r="1.900" fill="#4b2613" stroke="none"/><circle cx="18.500" cy="22" r="1.900" fill="#4b2613" stroke="none"/>', mot: 'Il chante en fa. Surtout quand on le râpe.' },
  { forme: 'boule', clair: '#4f8fd0', fonce: '#1f4f8f', details: trous('#9fe8ff', [12, 21, 1.6], [19, 23, 1.2], [22, 17, 1.8], [10, 14, 1.3]), mot: 'Remonté à la ligne par huit cents mètres de fond.' },
  { forme: 'coeur', clair: '#ffd7a0', fonce: '#ef6a5a', details: '<path d="M9 13q7 4 14 0 0 4-2 4t-2-1-2 2v6q0 2-1.500 2T14 24v-5q0-2-2-2-3 0-3-4z" fill="#ffd54a" stroke-width="1.300"/>', mot: 'Un peu trop sensible pour l’été.' },
  { forme: 'pyramide', clair: '#ffe27a', fonce: '#ffc02e', details: '<circle cx="16" cy="15" r="3" fill="#bfe9ff" stroke-width="1.500"/><path d="M11 27h10l-2 4-3-2-3 2z" fill="#ff6a33" stroke-width="1.300"/>', mot: 'Prochaine étape : un marché vraiment très loin.' },
  { forme: 'meule', clair: '#b8a0ff', fonce: '#6a4fd0', details: '<g fill="none" stroke="#fff" stroke-width="1.400"><ellipse cx="16" cy="13" rx="9" ry="2.600" transform="rotate(18 16 13)"/><ellipse cx="16" cy="13" rx="9" ry="2.600" transform="rotate(-18 16 13)"/></g>' + trous('#ffe14d', [16, 13, 1.7]), mot: 'À la fois mangée et pas mangée. Surtout mangée.' },
  { forme: 'meule', clair: '#fff0a6', fonce: '#e2353f', details: '<path d="m9 13-2-8 5 4 4-6 4 6 5-4-2 8q-7 3-14 0z" fill="#ffc933" stroke-width="1.700"/>' + etoile(16, 22, '#ffe14d'), mot: 'On ne le coupe pas. On lui demande la permission.' },
];

export const motDuFromage = (rang: number): string => FROMAGES[rang]!.mot;

export function imageFromage(rang: number): string {
  const { forme, clair, fonce, details } = FROMAGES[rang]!;
  return FORMES[forme](clair, fonce) + details;
}
