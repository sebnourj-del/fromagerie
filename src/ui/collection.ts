import { ATELIERS } from '../config/ateliers.ts';
import { COLLECTION } from '../config/collection.ts';
import { REGIONS } from '../config/regions.ts';
import { aEtiquette, bonusCollection, estComplet, ETIQUETTES_MAX, fromagesComplets, nombreEtiquettes } from '../core/collection.ts';
import type { Etat } from '../core/etat.ts';
import { EMBLEMES } from './carte.ts';
import { bouton, creer, creerBarre, creerFenetre, ecrire, icone } from './dom.ts';
import { imageFromage, motDuFromage } from './fromages.ts';

const pourcent = (part: number) => `+${Math.round(100 * part)}\u00a0%`;
const PART_ETIQUETTE = pourcent(COLLECTION.bonusParEtiquette);
const PART_COMPLET = pourcent(COLLECTION.bonusComplet);

export const ALBUM = '<path d="M5 4h20q2 0 2 2v22H8q-3 0-3-3z" fill="#e2353f"/><path d="M9 4v24" fill="none"/><path d="M13 11h10v10H13z" fill="#fff8ea" stroke-width="1.500"/><path d="m14.500 18.500 7-5v5z" fill="#ffc933" stroke-width="1.200"/>';

/** Un fromage se découvre quand son atelier est ouvert, ou qu'une étiquette a déjà été gagnée. */
const estConnu = (etat: Etat, atelier: number) =>
  atelier < etat.ateliers.length || REGIONS.some(({ id }) => aEtiquette(etat.collection, id, atelier));

/** Le volet Collection : un album de fromages, avec une étiquette par région. */
export class VoletCollection {
  readonly element = creer('div');
  private readonly lireEtat: () => Etat;
  private readonly fenetre = creerFenetre();
  private readonly contenu = creer('div', 'fiche');
  private readonly total = creer('div', 'titre');
  private readonly bonus = creer('div', 'bonus');
  private readonly barre = creerBarre();
  private readonly cartes: ((etat: Etat) => void)[] = [];
  /** Fromages dont une étiquette vient d'être gagnée, jusqu'à ce que le joueur ouvre l'album. */
  private readonly nouveaux = new Set<number>();
  /** Résumé de ce qui est affiché : l'album n'est redessiné que s'il a changé. */
  private affiche = '';

  constructor(lireEtat: () => Etat) {
    this.lireEtat = lireEtat;
    this.element.append(
      creer('article', 'etape', creer('span', 'visage', icone(ALBUM)), creer('div', 'infos', this.total, this.barre.element, this.bonus)),
      creer('p', 'aide', `Monte un atelier au niveau ${COLLECTION.niveau} pour gagner son étiquette dans la région : ${PART_ETIQUETTE} de revenus partout, pour toujours.`),
      creer('div', 'album', ...ATELIERS.map((_, i) => this.creerCarte(i))),
    );
    this.fenetre.append(this.contenu);
  }

  private creerCarte(atelier: number): HTMLElement {
    const nom = creer('span', 'nom-fromage');
    const pastilles = REGIONS.map(({ id }) => {
      const pastille = creer('i');
      pastille.dataset.region = id;
      return pastille;
    });
    const racine = bouton('fromage', () => this.ouvrirFiche(atelier), icone(imageFromage(atelier)), nom, creer('span', 'pastilles', ...pastilles));
    this.cartes.push((etat) => {
      const connu = estConnu(etat, atelier);
      ecrire(nom, connu ? ATELIERS[atelier]!.nom : `N° ${atelier + 1}`);
      racine.classList.toggle('inconnu', !connu);
      racine.classList.toggle('complet', estComplet(etat.collection, atelier));
      racine.classList.toggle('alerte', this.nouveaux.has(atelier));
      REGIONS.forEach(({ id }, i) => pastilles[i]!.classList.toggle('gagnee', aEtiquette(etat.collection, id, atelier)));
    });
    return racine;
  }

  private ouvrirFiche(atelier: number): void {
    const etat = this.lireEtat();
    const connu = estConnu(etat, atelier);
    const complet = estComplet(etat.collection, atelier);
    const portrait = icone(imageFromage(atelier));
    portrait.classList.toggle('silhouette', !connu);
    this.contenu.replaceChildren(
      portrait,
      creer('h2', '', connu ? ATELIERS[atelier]!.nom : 'Fromage inconnu'),
      creer('p', '', connu ? motDuFromage(atelier) : `Ouvre l’atelier n° ${atelier + 1} pour le découvrir.`),
      ...REGIONS.map(({ id, nom }) => {
        const gagnee = aEtiquette(etat.collection, id, atelier);
        return creer('div', gagnee ? 'etiquette gagnee' : 'etiquette',
          icone(EMBLEMES[id]), creer('b', '', nom), creer('span', '', gagnee ? PART_ETIQUETTE : `Niveau ${COLLECTION.niveau}`));
      }),
      creer('p', 'prime', complet ? `Fromage complet : ${PART_COMPLET} de revenus en prime !` : `Les cinq étiquettes : ${PART_COMPLET} de revenus en prime.`),
      bouton('simple principal', () => this.fenetre.close(), 'Fermer'),
    );
    this.fenetre.showModal();
    this.fenetre.scrollTop = 0;
  }

  signaler(atelier: number): void {
    this.nouveaux.add(atelier);
  }

  /** Le joueur quitte l'album : il a vu ses nouvelles étiquettes. */
  oublierNouveaux(): void {
    if (this.affiche !== '') this.nouveaux.clear();
    this.affiche = '';
  }

  alerte(): boolean {
    return this.nouveaux.size > 0;
  }

  actualiser(etat: Etat): void {
    const nombre = nombreEtiquettes(etat.collection);
    const resume = `${nombre}/${etat.ateliers.length}/${etat.region}/${[...this.nouveaux].join()}`;
    if (resume === this.affiche) return;
    this.affiche = resume;
    const complets = fromagesComplets(etat.collection);
    const s = complets > 1 ? 's' : '';
    ecrire(this.total, `${nombre} étiquette${nombre > 1 ? 's' : ''} sur ${ETIQUETTES_MAX}`);
    this.barre.remplir(nombre / ETIQUETTES_MAX);
    ecrire(this.bonus, `Revenus ${pourcent(bonusCollection(etat.collection) - 1)}${complets > 0 ? ` · ${complets} fromage${s} complet${s}` : ''}`);
    for (const maj of this.cartes) maj(etat);
  }
}
