import { BOOSTS, PRIX_LINGOTS } from '../config/boosts.ts';
import { acheterBoost, boostConseille, gainsDuSaut, prendreBoostGratuit, sauterDansLeTemps } from '../core/boosts.ts';
import type { Etat } from '../core/etat.ts';
import { formater, formaterDuree } from '../core/nombres.ts';
import { activer, bouton, CADEAU, creer, ECLAIR, ecrire, icone, LINGOT, SABLIER, SOURIS } from './dom.ts';
import { ressentir } from './sensations.ts';

interface Liens {
  lireEtat: () => Etat;
  apresAction: () => void;
  annoncer: (message: string) => void;
  voirManagers: () => void;
}

const DUREE = formaterDuree(BOOSTS.dureeS);

function creerArticle(image: string, titre: string, texte: HTMLElement | string, action: HTMLElement): HTMLElement {
  return creer('article', 'etape', creer('span', 'visage', icone(image)),
    creer('div', 'infos', creer('div', 'titre', titre), creer('div', 'bonus', texte)), action);
}

const boutonLingots = (prix: number, action: () => void): HTMLButtonElement =>
  bouton('achat prix-lingot', action, icone(LINGOT), creer('span', 'ligne cerne', String(prix)));

/** L'onglet Boutique. Tout s'y paie en lingots gagnés en jouant. */
export class EcranBoutique {
  readonly page = creer('section', 'page');
  private readonly liens: Liens;
  private readonly enCours = creer('p', 'aide');
  private readonly saut = creer('span');
  private readonly texteGratuit = creer('span', 'ligne cerne');
  private readonly gratuit = bouton('achat', () => this.prendreGratuit(), this.texteGratuit);
  private readonly boost = boutonLingots(PRIX_LINGOTS.boost, () => this.acheterBoost());
  private readonly boutonSaut = boutonLingots(PRIX_LINGOTS.saut, () => this.sauter());

  constructor(liens: Liens) {
    this.liens = liens;
    this.page.setAttribute('aria-label', 'Boutique');
    const revenus = `Revenus ×${BOOSTS.facteur} pendant ${DUREE}`;
    this.page.append(
      this.enCours,
      creerArticle(CADEAU, 'Boost offert', revenus, this.gratuit),
      creerArticle(ECLAIR, 'Boost', `${revenus}. Prolonge le boost en cours.`, this.boost),
      creerArticle(SABLIER, 'Saut dans le temps', this.saut, this.boutonSaut),
      creerArticle(SOURIS, 'Managers', 'Chaque candidat peut aussi se payer en lingots. Il reste jusqu’à la vente de la fromagerie.', bouton('simple', liens.voirManagers, 'Voir')),
    );
  }

  private prendreGratuit(): void {
    if (prendreBoostGratuit(this.liens.lireEtat())) this.fini(`Revenus ×${BOOSTS.facteur} pendant ${DUREE} !`);
  }

  private acheterBoost(): void {
    if (acheterBoost(this.liens.lireEtat())) this.fini(`${DUREE} de boost en plus !`);
  }

  private sauter(): void {
    const gains = sauterDansLeTemps(this.liens.lireEtat());
    if (gains) this.fini(`Une heure plus tard : +${formater(gains)} pièces !`);
  }

  private fini(message: string): void {
    ressentir('capacite');
    this.liens.annoncer(message);
    this.liens.apresAction();
  }

  /** Pour le « ! » : un boost offert, ou des lingots qui pourraient en lancer un. */
  alerte(etat: Etat): boolean {
    return etat.rechargeBoost <= 0 || boostConseille(etat);
  }

  actualiser(etat: Etat): void {
    if (this.page.hidden) return;
    const gains = gainsDuSaut(etat);
    const pret = etat.rechargeBoost <= 0;
    ecrire(this.enCours, etat.boost > 0
      ? `Boost en cours : revenus ×${BOOSTS.facteur} encore ${formaterDuree(etat.boost)}.`
      : boostConseille(etat) ? `Tes lingots dorment ! Un boost double tes revenus pendant ${DUREE}.`
        : 'Les lingots se gagnent avec les défis et les objectifs.');
    ecrire(this.texteGratuit, pret ? 'Gratuit' : formaterDuree(etat.rechargeBoost));
    ecrire(this.saut, gains.gt(0)
      ? `Une heure de production tout de suite : +${formater(gains)} pièces`
      : 'Il faut un manager à chaque étape pour produire.');
    activer(this.gratuit, pret);
    activer(this.boost, etat.lingots >= PRIX_LINGOTS.boost);
    activer(this.boutonSaut, etat.lingots >= PRIX_LINGOTS.saut && gains.gt(0));
  }
}
