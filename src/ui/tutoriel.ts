import type { Etat } from '../core/etat.ts';
import { avancerTutoriel, ETAPES_TUTORIEL, tutorielEnCours } from '../core/tutoriel.ts';
import { CENTRE_PUITS, PUITS, SOL_ETAGE, SOL_SURFACE } from './decors.ts';
import { bouton, creer, ecrire, icone, SOURIS } from './dom.ts';

interface Etape {
  texte: string;
  /** Rangée visée : 0 = la surface, 1 = le premier atelier. */
  rangee: 0 | 1;
  /** Un point du dessin, ou un bouton de la rangée. */
  cible: { x: number; y: number } | string;
}

const ETAPES: readonly Etape[] = [
  { texte: 'Touche la cuve : ta souris prépare du fromage.', rangee: 1, cible: { x: PUITS + 194, y: SOL_ETAGE - 26 } },
  { texte: 'Touche le monte-charge pour remonter le fromage.', rangee: 0, cible: { x: CENTRE_PUITS, y: SOL_SURFACE - 25 } },
  { texte: 'Touche la camionnette pour aller le vendre au marché.', rangee: 0, cible: { x: PUITS + 124, y: SOL_SURFACE - 16 } },
  { texte: 'Continue à toucher les trois étapes, puis achète un niveau.', rangee: 1, cible: '.achat' },
  { texte: 'Recrute un manager : il travaillera même jeu fermé.', rangee: 1, cible: '.poste' },
];

/** La bulle d'aide du début, et le cercle qui montre où toucher. */
export class Tutoriel {
  readonly element: HTMLElement;
  private readonly texte = creer('p');
  private readonly compteur = creer('span', 'compteur');
  private readonly halo = creer('span', 'halo');
  private affichee = -1;

  constructor(passer: () => void) {
    this.element = creer('aside', 'tutoriel', creer('span', 'visage', icone(SOURIS)),
      creer('div', 'infos', this.compteur, this.texte), bouton('simple', passer, 'Passer'));
    this.element.setAttribute('aria-live', 'polite');
  }

  /** `rangees` : la surface, puis les ateliers. Elles sont recréées quand un atelier s'ouvre. */
  actualiser(etat: Etat, rangees: () => readonly HTMLElement[]): void {
    avancerTutoriel(etat);
    const enCours = tutorielEnCours(etat);
    this.element.hidden = !enCours;
    if (!enCours) {
      this.halo.remove();
      this.affichee = -1;
      return;
    }
    if (this.affichee === etat.tutoriel && this.halo.isConnected) return;
    this.affichee = etat.tutoriel;
    this.montrer(ETAPES[etat.tutoriel]!, rangees());
  }

  private montrer({ texte, rangee, cible }: Etape, rangees: readonly HTMLElement[]): void {
    ecrire(this.texte, texte);
    ecrire(this.compteur, `${this.affichee + 1} / ${ETAPES_TUTORIEL}`);
    const racine = rangees[rangee];
    const surBouton = typeof cible === 'string';
    const parent = surBouton ? racine?.querySelector(cible) : racine;
    if (!parent) return;
    this.halo.classList.toggle('sur-bouton', surBouton);
    this.halo.style.left = surBouton ? '' : `${cible.x}px`;
    this.halo.style.top = surBouton ? '' : `${cible.y}px`;
    parent.append(this.halo);
    this.halo.scrollIntoView({ block: 'center' });
  }
}
