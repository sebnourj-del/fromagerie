import { ATELIERS } from '../config/ateliers.ts';
import type { ConfigManager } from '../config/managers.ts';
import { TRANSPORT, VENTE } from '../config/navettes.ts';
import { etapeDe, toutesLesCibles, type Cible, type Etat, type Recrue } from '../core/etat.ts';
import { capacite, chargement, productionAtelier, type Debits } from '../core/formules.ts';
import {
  activerCapacite, candidats, configManager, coutRecrue, coutRecrueLingots, effets, estAutomatique, metierDe, mettreEnPoste, recrueEnPoste, recruter,
  type Monnaie,
} from '../core/managers.ts';
import { formater, formaterDuree, formaterPrix } from '../core/nombres.ts';
import { prochainPalier } from '../core/paliers.ts';
import { activer, bouton, creer, creerFenetre, ecrire, icone, LINGOT, PLUS } from './dom.ts';
import { ressentir } from './sensations.ts';
import { effetCourt, portrait, texteCapacite, textePalier, textePassif } from './portraits.ts';

interface Liens {
  lireEtat: () => Etat;
  /** Appelé après chaque recrutement, changement de poste ou capacité. */
  apresAction: () => void;
  annoncer: (message: string) => void;
}

type MiseAJour = (etat: Etat, d: Debits) => void;

export function nomEtape(cible: Cible): string {
  if (typeof cible === 'number') return ATELIERS[cible]!.nom;
  return (cible === 'transport' ? TRANSPORT : VENTE).nom;
}

function caracteristiques(etat: Etat, cible: Cible): string {
  const etape = etapeDe(etat, cible);
  const e = effets(etat, cible);
  if (typeof cible === 'number') {
    const config = ATELIERS[cible]!;
    return `Niveau ${etape.niveau} · ${formater(productionAtelier(config, etape.niveau, e.production * e.cadence))}/s · une fournée toutes les ${config.dureeCycle} s`;
  }
  const config = cible === 'transport' ? TRANSPORT : VENTE;
  return `Niveau ${etape.niveau} · porte ${formater(capacite(config, etape.niveau, e.force))} · charge ${formater(chargement(config, etape.niveau, e.force))}/s · ${e.travailleurs} souris`;
}

function etatCapacite(recrue: Recrue): { texte: string; classe: 'prete' | 'active' | 'attente' } {
  if (recrue.effet > 0) return { texte: formaterDuree(recrue.effet), classe: 'active' };
  if (recrue.recharge > 0) return { texte: formaterDuree(recrue.recharge), classe: 'attente' };
  return { texte: effetCourt(configManager(recrue.id).capacite), classe: 'prete' };
}

/** L'onglet Managers, la fenêtre d'équipe et les portraits posés sur la chaîne. */
export class EcranManagers {
  readonly page = creer('section', 'page');
  private readonly liens: Liens;
  private readonly fenetre = creerFenetre();
  private readonly contenu = creer('div');
  private cartes: MiseAJour[] = [];
  private lignes: MiseAJour[] = [];

  constructor(liens: Liens) {
    this.liens = liens;
    this.page.setAttribute('aria-label', 'Managers');
    this.fenetre.append(this.contenu, creer('div', 'choix', bouton('simple principal', () => this.fenetre.close(), 'Fermer')));
  }

  /** Recrée l'onglet : au départ, après un import, et quand un atelier s'ouvre. */
  reconstruire(): void {
    this.cartes = [];
    this.page.replaceChildren(
      creer('p', 'aide', 'Un manager fait tourner son étape tout seul, même quand le jeu est fermé.'),
      ...toutesLesCibles(this.liens.lireEtat()).map((cible) => this.creerCarte(cible)),
    );
  }

  actualiser(etat: Etat, d: Debits): void {
    if (!this.page.hidden) for (const maj of this.cartes) maj(etat, d);
    if (this.fenetre.open) for (const maj of this.lignes) maj(etat, d);
  }

  /** Vrai s'il manque un manager qu'on peut déjà se payer. */
  aRecruter(etat: Etat): boolean {
    return toutesLesCibles(etat).some((cible) => !estAutomatique(etapeDe(etat, cible))
      && candidats(etat, cible).some((c) => coutRecrue(etat, cible, c.id).lte(etat.pieces)));
  }

  /** Portrait posé sur la chaîne : recruter s'il n'y a personne, sinon lancer la capacité. */
  creerPoste(cible: Cible): { element: HTMLElement; actualiser: (etat: Etat) => void } {
    const image = creer('span', 'visage');
    const texte = creer('span', 'legende');
    const element = bouton('poste', () => this.toucherPoste(cible), image, texte);
    let affiche: string | null | undefined;
    const actualiser = (etat: Etat) => {
      const recrue = recrueEnPoste(etapeDe(etat, cible));
      if (affiche !== (recrue?.id ?? null)) {
        affiche = recrue?.id ?? null;
        const config = recrue && configManager(recrue.id);
        image.replaceChildren(config ? portrait(config) : icone(PLUS));
        element.dataset.rarete = config?.rarete ?? 'aucun';
        element.setAttribute('aria-label', config
          ? `${config.nom}, ${nomEtape(cible)} : ${texteCapacite(config.capacite)}`
          : `Recruter un manager : ${nomEtape(cible)}`);
      }
      const { texte: libelle, classe } = recrue ? etatCapacite(recrue) : { texte: 'Recruter', classe: 'prete' };
      ecrire(texte, libelle);
      if (element.dataset.capacite !== classe) element.dataset.capacite = classe;
    };
    return { element, actualiser };
  }

  private toucherPoste(cible: Cible): void {
    if (estAutomatique(etapeDe(this.liens.lireEtat(), cible))) this.lancerCapacite(cible);
    else this.ouvrirEquipe(cible);
  }

  private lancerCapacite(cible: Cible): void {
    const etat = this.liens.lireEtat();
    const recrue = recrueEnPoste(etapeDe(etat, cible));
    if (!recrue) return;
    const { nom, capacite: effet } = configManager(recrue.id);
    if (activerCapacite(etat, cible)) {
      ressentir('capacite');
      this.liens.annoncer(`${nom} : ${texteCapacite(effet)} !`);
      this.liens.apresAction();
    } else this.liens.annoncer(`${nom} se repose encore ${formaterDuree(recrue.recharge)}.`);
  }

  // ---------- Onglet ----------

  private creerCarte(cible: Cible): HTMLElement {
    const poste = this.creerPoste(cible);
    const nom = creer('div', 'sous');
    const bonus = creer('div', 'bonus');
    const carte = creer('article', 'etape',
      poste.element,
      creer('div', 'infos', creer('div', 'titre', nomEtape(cible)), nom, bonus),
      bouton('simple', () => this.ouvrirEquipe(cible), 'Équipe'),
    );
    this.cartes.push((etat) => {
      poste.actualiser(etat);
      const recrue = recrueEnPoste(etapeDe(etat, cible));
      const config = recrue && configManager(recrue.id);
      ecrire(nom, config ? `${config.nom} · niv. ${recrue.niveau}` : 'Personne en poste');
      ecrire(bonus, config ? textePassif(config.passif, recrue.niveau) : 'Touche l’étape pour la faire travailler');
    });
    return carte;
  }

  // ---------- Fenêtre d'équipe ----------

  ouvrirEquipe(cible: Cible): void {
    this.remplirEquipe(cible);
    if (!this.fenetre.open) this.fenetre.showModal();
    this.fenetre.scrollTop = 0;
    this.liens.apresAction();
  }

  private remplirEquipe(cible: Cible): void {
    const etat = this.liens.lireEtat();
    const { recrues } = etapeDe(etat, cible);
    this.lignes = [];
    const stats = creer('p', 'aide');
    const palier = creer('p', 'aide');
    this.lignes.push((courant) => {
      const suivant = prochainPalier(metierDe(cible), etapeDe(courant, cible).niveau);
      ecrire(stats, caracteristiques(courant, cible));
      ecrire(palier, `Palier au niveau ${suivant.niveau} : ${textePalier(suivant.bonus)}`);
    });
    const equipe = recrues.length === 0 ? [] : [creer('h3', '', 'Ton équipe'), ...recrues.map((r) => this.ligneRecrue(cible, r))];
    this.contenu.replaceChildren(
      creer('h2', '', nomEtape(cible)), stats, palier, ...equipe,
      creer('h3', '', 'Candidats'),
      creer('p', 'aide', 'Choisis avant de payer. Un manager déjà dans l’équipe gagne un niveau. Les candidats changent après chaque recrutement.'),
      ...candidats(etat, cible).map((c) => this.ligneCandidat(cible, c)),
    );
  }

  private creerLigne(config: ConfigManager, niveau: number, aDroite: HTMLElement): HTMLElement {
    const image = creer('span', 'visage', portrait(config));
    const rarete = creer('span', 'rarete', config.rarete);
    const ligne = creer('div', 'candidat', image, creer('div', 'infos',
      creer('div', 'titre', config.nom), rarete,
      creer('div', 'bonus', textePassif(config.passif, niveau)),
      creer('div', 'bonus', texteCapacite(config.capacite)),
      creer('div', 'recharge', `Recharge : ${formaterDuree(config.capacite.recharge)}`)), aDroite);
    ligne.dataset.rarete = config.rarete;
    return ligne;
  }

  private ligneRecrue(cible: Cible, recrue: Recrue): HTMLElement {
    const enPoste = etapeDe(this.liens.lireEtat(), cible).enPoste === recrue.id;
    const choisir = bouton('simple', () => {
      mettreEnPoste(this.liens.lireEtat(), cible, recrue.id);
      this.apresChangement(cible);
    }, enPoste ? 'En poste' : 'Choisir');
    choisir.disabled = enPoste;
    const ligne = this.creerLigne(configManager(recrue.id), recrue.niveau, choisir);
    ligne.querySelector('.rarete')!.append(` · niv. ${recrue.niveau}`);
    return ligne;
  }

  private ligneCandidat(cible: Cible, config: ConfigManager): HTMLElement {
    const actuel = etapeDe(this.liens.lireEtat(), cible).recrues.find((r) => r.id === config.id);
    const prix = creer('span', 'ligne cerne');
    const engager = (monnaie: Monnaie) => {
      if (!recruter(this.liens.lireEtat(), cible, config.id, monnaie)) return;
      ressentir('recrue');
      this.liens.annoncer(actuel ? `${config.nom} passe niveau ${actuel.niveau} !` : `${config.nom} rejoint l’équipe !`);
      this.apresChangement(cible);
    };
    const achat = bouton('achat', () => engager('pieces'), creer('span', 'ligne cerne', actuel ? `Niv. ${actuel.niveau + 1}` : 'Recruter'), prix);
    const lingots = coutRecrueLingots(config.id);
    const enLingots = bouton('achat prix-lingot', () => engager('lingots'), icone(LINGOT), creer('span', 'ligne cerne', String(lingots)));
    enLingots.setAttribute('aria-label', `${config.nom} pour ${lingots} lingots`);
    this.lignes.push((etat, d) => {
      const cout = coutRecrue(etat, cible, config.id);
      const possible = cout.lte(etat.pieces);
      const attente = possible ? '' : ` · ${formaterDuree(cout.sub(etat.pieces).div(d.revenu).toNumber())}`;
      ecrire(prix, formaterPrix(cout) + attente);
      activer(achat, possible);
      activer(enLingots, etat.lingots >= lingots);
    });
    return this.creerLigne(config, (actuel?.niveau ?? 0) + 1, creer('div', 'achats', achat, enLingots));
  }

  private apresChangement(cible: Cible): void {
    this.remplirEquipe(cible);
    this.liens.apresAction();
  }
}
