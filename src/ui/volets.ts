import type { Etat } from '../core/etat.ts';
import { bouton, creer, icone } from './dom.ts';

interface Volet {
  bouton: HTMLButtonElement;
  contenu: HTMLElement;
  alerte: (etat: Etat) => boolean;
}

/** Deux ou trois boutons en haut d'un onglet, qui montrent chacun leur contenu. */
export class Volets {
  readonly element = creer('div', 'volets');
  private readonly liste: Volet[] = [];
  private readonly auChoix: () => void;

  /** `auChoix` : appelé quand le joueur change de volet, pour le remplir. */
  constructor(auChoix: () => void) {
    this.auChoix = auChoix;
  }

  /** Le premier volet ajouté est celui ouvert au départ. */
  ajouter(titre: string, image: string, contenu: HTMLElement, alerte: (etat: Etat) => boolean): void {
    const b = bouton('', () => {
      this.ouvrir(contenu);
      this.auChoix();
    }, icone(image), titre);
    this.element.append(b);
    this.liste.push({ bouton: b, contenu, alerte });
    this.ouvrir(this.liste[0]!.contenu);
  }

  ouvrir(contenu: HTMLElement): void {
    for (const volet of this.liste) {
      volet.contenu.hidden = volet.contenu !== contenu;
      volet.bouton.setAttribute('aria-pressed', String(volet.contenu === contenu));
    }
  }

  /** Les « ! » sur les boutons. */
  actualiser(etat: Etat): void {
    for (const { bouton: b, alerte } of this.liste) b.classList.toggle('alerte', alerte(etat));
  }
}
