import { bouton, creer } from './dom.ts';

/** Fenêtre affichée quand le jeu tourne déjà dans un autre onglet. Seul le bouton permet d'en sortir. */
export function montrerOuvertAilleurs(): void {
  const fenetre = creer('dialog', '',
    creer('h2', '', 'Le jeu est ouvert ailleurs'),
    creer('p', '', 'Tu joues dans un autre onglet ou dans l’application installée. Cette fenêtre est en pause pour protéger ta partie.'),
    creer('div', 'choix', bouton('simple principal', () => location.reload(), 'Jouer ici')));
  fenetre.addEventListener('cancel', (e) => e.preventDefault());
  fenetre.addEventListener('close', () => fenetre.showModal());
  document.body.append(fenetre);
  fenetre.showModal();
}
