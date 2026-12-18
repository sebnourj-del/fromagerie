/** Petits outils pour construire la page une seule fois, puis ne changer que ce qui bouge. */

export function creer<K extends keyof HTMLElementTagNameMap>(
  balise: K, classe = '', ...enfants: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  element.append(...enfants);
  return element;
}

export function bouton(classe: string, action: () => void, ...enfants: (Node | string)[]): HTMLButtonElement {
  const element = creer('button', classe, ...enfants);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

/** Change le texte seulement s'il est différent. */
export function ecrire(element: HTMLElement, texte: string): void {
  if (element.textContent !== texte) element.textContent = texte;
}

export function activer(element: HTMLButtonElement, actif: boolean): void {
  if (element.disabled === actif) element.disabled = !actif;
}

/** Icône SVG écrite dans le code (jamais de texte venant du joueur ici). */
export function icone(contenu: string): SVGElement {
  const modele = document.createElement('template');
  modele.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true" stroke="#4b2613" stroke-width="2" stroke-linejoin="round">${contenu}</svg>`;
  return modele.content.firstElementChild as SVGElement;
}

export const PIECE = '<circle cx="16" cy="16" r="14" fill="#e8930f"/><circle cx="16" cy="15" r="11.500" fill="#ffd54a" stroke="none"/><path d="M8 19 22 10l2 4v6H8z" fill="#fff6cf" stroke-width="1.700"/><circle cx="13" cy="17.500" r="1.200" fill="#e8930f" stroke="none"/><circle cx="19" cy="15.500" r="1.500" fill="#e8930f" stroke="none"/>';
export const ENGRENAGE = '<path d="m13 3-1 4-3 1.500-4-1-3 5 3 3v2l-3 3 3 5 4-1 3 1.500 1 3h6l1-3 3-1.500 4 1 3-5-3-3v-2l3-3-3-5-4 1-3-1.500-1-4z" transform="translate(.6 1) scale(.95)" fill="#c98a52"/><circle cx="16" cy="16" r="4" fill="#fff8ea"/>';
export const PLUS = '<path d="M12 5h8v7h7v8h-7v7h-8v-7H5v-8h7z" fill="#fff"/>';
export const CUVE = '<path d="M4 10h24q0 17-8 17h-8q-8 0-8-17z" fill="#f08a4b"/><ellipse cx="16" cy="10" rx="12" ry="3.500" fill="#fffdf2"/>';
export const SOURIS = '<circle cx="7" cy="10" r="5.500" fill="#ffa9a0"/><circle cx="25" cy="10" r="5.500" fill="#ffa9a0"/><ellipse cx="16" cy="19" rx="12" ry="10" fill="#f0d3b0"/><ellipse cx="16" cy="23.500" rx="6" ry="4.500" fill="#fff6e8" stroke="none"/><ellipse cx="11" cy="18" rx="1.700" ry="2.400" fill="#4b2613" stroke="none"/><ellipse cx="21" cy="18" rx="1.700" ry="2.400" fill="#4b2613" stroke="none"/><ellipse cx="16" cy="21.500" rx="2" ry="1.500" fill="#ff7d7d" stroke-width="1.200"/>';

export const LINGOT = '<path d="m8 9h16l5 14H3z" fill="#ffb52e"/><path d="m8 9h16l2 5H6z" fill="#ffe58a"/>';
export const ECLAIR = '<path d="M19 2 6 18h8l-2 12 14-17h-9z" fill="#ffe14d"/>';
export const CADEAU = '<path d="M4 13h24v16H4z" fill="#ff6b57"/><path d="M2 8h28v6H2z" fill="#ff8f7d"/><path d="M13 8h6v21h-6z" fill="#ffe14d"/><path d="M16 8Q8 8 8 4t8 4q8-8 8-4t-8 4z" fill="#ffe14d"/>';
export const SABLIER = '<path d="M8 5h16q0 7-6 11 6 4 6 11H8q0-7 6-11-6-4-6-11z" fill="#c8f1ff"/><path d="M11 26q1-5 5-6 4 1 5 6z" fill="#ffc933" stroke-width="1.500"/><path d="M6 3h20v4H6zM6 25h20v4H6z" fill="#b8733a"/>';
export const CIBLE = '<circle cx="16" cy="16" r="13" fill="#ff6b57"/><circle cx="16" cy="16" r="8" fill="#fff"/><circle cx="16" cy="16" r="3.500" fill="#ff6b57"/>';
export const PANIER = '<path d="M4 12h24l-3 16H7z" fill="#e0a052"/><path d="M9 12q0-9 7-9t7 9" fill="none"/><path d="M6 18h20M7 23h18" fill="none" stroke-width="1.800"/>';

export const ETOILE = '<path d="m16 3 4 9 10 1-7.500 6.500 2.500 9.500-9-5-9 5 2.500-9.500L2 13l10-1z" fill="#ffe14d"/>';
export const CAISSE = '<path d="M3 12h26v15H3z" fill="#c9803f"/><path d="M3 19h26" fill="none"/><circle cx="11" cy="9" r="5" fill="#ffc933"/><circle cx="20" cy="8" r="5" fill="#ffc933"/><path d="M3 12h26v3H3z" fill="#e0a052"/>';
export const ETIQUETTE = '<path d="M4 4h12l13 13-12 12L4 16z" fill="#6fd07a"/><circle cx="10" cy="10" r="2.500" fill="#fff"/><path d="m13 20 7-5" stroke-width="3" fill="none"/>';
export const RUBAN = '<path d="m10 18-3 12 9-4 9 4-3-12z" fill="#e2353f"/><circle cx="16" cy="12" r="10" fill="#ffc933"/><circle cx="16" cy="12" r="5" fill="#fff3b8"/>';
export const LUNE = '<path d="M21 4a13 13 0 1 0 7 18A11 11 0 0 1 21 4z" fill="#ffe58a"/>';

/** Barre de progression. `remplir` ne touche au style que si l'affichage change. */
export function creerBarre(): { element: HTMLElement; remplir: (part: number) => void } {
  const plein = creer('span');
  let affiche = -1;
  const remplir = (part: number) => {
    const arrondi = Math.round(Math.min(1, Math.max(0, part)) * 200) / 200;
    if (arrondi === affiche) return;
    affiche = arrondi;
    plein.style.transform = `scaleX(${arrondi})`;
  };
  return { element: creer('div', 'barre', plein), remplir };
}

/** Fenêtre qui se ferme aussi en touchant à côté. */
export function creerFenetre(): HTMLDialogElement {
  const fenetre = creer('dialog');
  fenetre.addEventListener('click', (e) => {
    const { left, right, top, bottom } = fenetre.getBoundingClientRect();
    const dehors = e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom;
    if (e.target === fenetre && dehors) fenetre.close();
  });
  document.body.append(fenetre);
  return fenetre;
}
