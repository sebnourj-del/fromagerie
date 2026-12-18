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
