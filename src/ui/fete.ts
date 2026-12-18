import { creer } from './dom.ts';

const COULEURS = ['#ffc53d', '#ff6b52', '#6cc53c', '#3d9be0', '#a77be8', '#fff8ea'];
const DUREE_MS = 1500;

/** Une pluie de confettis pour les grands moments. Rien si le téléphone demande moins d'animations. */
export function feter(nombre = 28): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const pluie = creer('div', 'confettis');
  for (let i = 0; i < nombre; i++) {
    const morceau = creer('i');
    morceau.style.left = `${Math.random() * 100}%`;
    morceau.style.background = COULEURS[i % COULEURS.length]!;
    morceau.style.animationDelay = `${Math.random() * 350}ms`;
    morceau.style.setProperty('--derive', `${Math.random() * 120 - 60}px`);
    pluie.append(morceau);
  }
  document.body.append(pluie);
  setTimeout(() => pluie.remove(), DUREE_MS + 400);
}
