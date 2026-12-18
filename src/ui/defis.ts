import { DEFIS, type TypeDefi } from '../config/defis.ts';
import { defiReussi, PLACES, recupererDefi, valeurDefi } from '../core/defis.ts';
import type { Etat } from '../core/etat.ts';
import { formaterDuree } from '../core/nombres.ts';
import { activer, bouton, creer, creerBarre, ecrire, icone, LINGOT } from './dom.ts';
import { feter } from './fete.ts';
import { ressentir } from './sensations.ts';

interface Liens {
  lireEtat: () => Etat;
  apresAction: () => void;
  annoncer: (message: string) => void;
}

const MS_PAR_JOUR = 24 * 3600 * 1000;

/** Numéro du jour, à l'heure du téléphone : il change à minuit. */
export function jourLocal(maintenant: number): number {
  const decalage = new Date(maintenant).getTimezoneOffset() * 60_000;
  return Math.floor((maintenant - decalage) / MS_PAR_JOUR);
}

function secondesAvantMinuit(): number {
  const minuit = new Date();
  minuit.setHours(24, 0, 0, 0);
  return (minuit.getTime() - Date.now()) / 1000;
}

function texteDefi(type: TypeDefi, n: number): string {
  switch (type) {
    case 'livraisons': return `Livre ${n} fois au marché`;
    case 'niveaux': return `Achète ${n} niveaux`;
    case 'capacites': return `Lance ${n} capacités de managers`;
    case 'recrutements': return `Recrute ${n} managers (doubles compris)`;
    case 'boosts': return n === 1 ? 'Lance un boost de revenus' : `Lance ${n} boosts de revenus`;
    case 'voyages': return `Change ${n} fois de région`;
    case 'ventes': return n === 1 ? 'Vends une fromagerie' : `Vends ${n} fromageries`;
  }
}

/** Les trois défis du jour et la carte de fidélité. */
export class PanneauDefis {
  readonly element = creer('div');
  private readonly liens: Liens;
  private readonly delai = creer('p', 'aide');
  private readonly compte = creer('div', 'sous');
  private readonly tampons = Array.from({ length: DEFIS.tampons }, () => creer('i'));
  private readonly cartes: ((etat: Etat) => void)[] = [];

  constructor(liens: Liens) {
    this.liens = liens;
    const rangee = creer('div', 'tampons', ...this.tampons);
    rangee.setAttribute('aria-hidden', 'true');
    this.element.append(
      creer('h2', 'section', 'Défis du jour'), this.delai,
      ...Array.from({ length: PLACES }, (_, place) => this.creerCarte(place)),
      creer('article', 'etape', creer('div', 'infos', creer('div', 'titre', 'Carte de fidélité'), rangee, this.compte)),
    );
  }

  private creerCarte(place: number): HTMLElement {
    const titre = creer('div', 'titre');
    const barre = creerBarre();
    const compte = creer('div', 'sous');
    const gain = creer('span', 'ligne cerne');
    const achat = bouton('achat prix-lingot', () => this.recuperer(place), icone(LINGOT), gain);
    achat.setAttribute('aria-label', `Récupérer ${DEFIS.lingots[place]} lingots`);
    this.cartes.push((etat) => {
      const defi = etat.defis.liste[place];
      if (!defi) return;
      const valeur = valeurDefi(defi.type, place);
      const reussi = defiReussi(etat, place);
      ecrire(titre, texteDefi(defi.type, valeur));
      barre.remplir(defi.fait / valeur);
      ecrire(compte, defi.recupere ? 'Terminé' : reussi ? 'Réussi !' : `${defi.fait} / ${valeur}`);
      ecrire(gain, defi.recupere ? 'Reçu' : `+${DEFIS.lingots[place]}`);
      activer(achat, reussi && !defi.recupere);
    });
    return creer('article', 'etape', creer('div', 'infos', titre, barre.element, compte), achat);
  }

  private recuperer(place: number): void {
    const gain = recupererDefi(this.liens.lireEtat(), place);
    if (!gain) return;
    const { lingots, carte } = gain;
    const complet = this.liens.lireEtat().defis.liste.every((d) => d.recupere);
    ressentir(complet ? 'fanfare' : 'lingots');
    if (complet) feter();
    if (carte) this.liens.annoncer(`Carte pleine ! +${lingots} lingots`);
    else this.liens.annoncer(complet ? `Journée réussie ! +${lingots} lingots et un tampon` : `+${lingots} lingots !`);
    this.liens.apresAction();
  }

  alerte(etat: Etat): boolean {
    return etat.defis.liste.some((defi, place) => !defi.recupere && defiReussi(etat, place));
  }

  actualiser(etat: Etat): void {
    const { tampons } = etat.defis;
    ecrire(this.delai, `Nouveaux défis dans ${formaterDuree(secondesAvantMinuit())}. Un défi réussi n’est jamais perdu.`);
    for (const maj of this.cartes) maj(etat);
    this.tampons.forEach((t, i) => t.classList.toggle('plein', i < tampons));
    ecrire(this.compte, `3 défis = 1 tampon. ${DEFIS.tampons} tampons = ${DEFIS.lingotsCarte} lingots. Sans date limite.`);
  }
}
