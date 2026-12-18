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
  modele.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true" stroke="#2c2150" stroke-width="2.5" stroke-linejoin="round">${contenu}</svg>`;
  return modele.content.firstElementChild as SVGElement;
}

export const PIECE = '<circle cx="16" cy="16" r="13" fill="#ffc933"/><path d="M8 19 22 10l2 4v6H8z" fill="#fff3b8"/><circle cx="19" cy="17" r="1" fill="#2c2150"/>';
export const ENGRENAGE = '<path d="m13 3-1 4-3 1.500-4-1-3 5 3 3v2l-3 3 3 5 4-1 3 1.500 1 3h6l1-3 3-1.500 4 1 3-5-3-3v-2l3-3-3-5-4 1-3-1.500-1-4z" transform="translate(.6 1) scale(.95)" fill="#fff"/><circle cx="16" cy="16" r="4" fill="#2d8fe6"/>';
export const PLUS = '<path d="M12 5h8v7h7v8h-7v7h-8v-7H5v-8h7z" fill="#fff"/>';
export const CUVE = '<path d="M4 10h24q0 17-8 17h-8q-8 0-8-17z" fill="#f08a4b"/><ellipse cx="16" cy="10" rx="12" ry="3.500" fill="#fffdf2"/>';
export const SOURIS = '<circle cx="7" cy="11" r="5" fill="#ffb3c4"/><circle cx="25" cy="11" r="5" fill="#ffb3c4"/><ellipse cx="16" cy="19" rx="11" ry="9" fill="#cdc9df"/><circle cx="12" cy="18" r=".8" fill="#2c2150"/><circle cx="20" cy="18" r=".8" fill="#2c2150"/><circle cx="16" cy="23" r="1.500" fill="#ff7d98"/>';

export const LINGOT = '<path d="m8 9h16l5 14H3z" fill="#ffb52e"/><path d="m8 9h16l2 5H6z" fill="#ffe58a"/>';
export const ECLAIR = '<path d="M19 2 6 18h8l-2 12 14-17h-9z" fill="#ffe14d"/>';
export const CADEAU = '<path d="M4 13h24v16H4z" fill="#ff6b57"/><path d="M2 8h28v6H2z" fill="#ff8f7d"/><path d="M13 8h6v21h-6z" fill="#ffe14d"/><path d="M16 8Q8 8 8 4t8 4q8-8 8-4t-8 4z" fill="#ffe14d"/>';
export const SABLIER = '<path d="M8 5h16q0 7-6 11 6 4 6 11H8q0-7 6-11-6-4-6-11z" fill="#c8f1ff"/><path d="M11 26q1-5 5-6 4 1 5 6z" fill="#ffc933" stroke-width="1.500"/><path d="M6 3h20v4H6zM6 25h20v4H6z" fill="#b8733a"/>';
export const CIBLE = '<circle cx="16" cy="16" r="13" fill="#ff6b57"/><circle cx="16" cy="16" r="8" fill="#fff"/><circle cx="16" cy="16" r="3.500" fill="#ff6b57"/>';
export const PANIER = '<path d="M4 12h24l-3 16H7z" fill="#e0a052"/><path d="M9 12q0-9 7-9t7 9" fill="none"/><path d="M6 18h20M7 23h18" fill="none" stroke-width="1.800"/>';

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
