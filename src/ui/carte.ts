import { REGIONS, type ConfigRegion, type IdRegion } from '../config/regions.ts';
import type { Etat } from '../core/etat.ts';
import { etoilesTotales } from '../core/etoiles.ts';
import { Decimal, formater } from '../core/nombres.ts';
import { attenteDe, etoilesRequises, regionOuverte, voyager } from '../core/regions.ts';
import { bouton, creer, ecrire, icone } from './dom.ts';
import { TEXTES_REGLES } from './regle.ts';
import { ressentir } from './sensations.ts';

interface Liens {
  lireEtat: () => Etat;
  annoncer: (message: string) => void;
  /** Appelé en arrivant dans une région : la chaîne entière est à redessiner. */
  apresVoyage: () => void;
}

/** Emblème rond de chaque région, aussi affiché dans le bandeau du haut. */
export const EMBLEMES: Record<IdRegion, string> = {
  vallon: '<g stroke="none"><path d="M0 0h32v32H0z" fill="#8ed8fa"/><circle cx="23" cy="9" r="4" fill="#fff0a0"/><path d="M-2 24Q8 10 19 24v9H-2z" fill="#a9e077"/><path d="M8 27q12-14 26 0v6H8z" fill="#5fb046"/></g><path d="M8 25v-6l4-4 4 4v6z" fill="#fff6e8" stroke-width="1.300"/><path d="m6.500 19.500 5.500-5.500 5.500 5.500" fill="none" stroke="#d9402f" stroke-width="2.200"/>',
  montagne: '<g stroke="none"><path d="M0 0h32v32H0z" fill="#9cc7f2"/><path d="m13 5 16 25H-3z" fill="#6f8ec9"/><path d="m13 5 6 9-3 0-3 3-3-3-3 0z" fill="#fff"/><path d="m24 13 11 18H13z" fill="#8fa9d8"/><path d="m24 13 4 7-2 0-2 2-2-2-2 0z" fill="#fff"/><path d="M0 27q16-6 32 0v5H0z" fill="#fff"/></g>',
  mer: '<g stroke="none"><path d="M0 0h32v32H0z" fill="#a6e6f8"/><circle cx="8" cy="8" r="3.500" fill="#fff2a8"/><path d="M17 5v14h10z" fill="#fffaf0"/><path d="M15 8v11H7z" fill="#ff7a62"/><path d="M6 20h21l-4 6H10z" fill="#a5673a"/><path d="M0 24q4-3 8 0t8 0 8 0 8 0v8H0z" fill="#2f9ed6"/><path d="M0 28q4-3 8 0t8 0 8 0 8 0v4H0z" fill="#63d5d8"/></g>',
  volcan: '<g stroke="none"><path d="M0 0h32v32H0z" fill="#ffa566"/><circle cx="16" cy="9" r="7" fill="#ffe27a" opacity=".8"/><path d="m12 11h8l10 21H2z" fill="#6b3038"/><path d="M12 11h8l1 3-2 6-3-5-1 10-3-8-1-3z" fill="#ff6a33"/><path d="M13 11h6l-2 5-1-2-1 5-1-5z" fill="#ffd75a"/></g>',
  lune: '<g stroke="none"><path d="M0 0h32v32H0z" fill="#2f2569"/><circle cx="17" cy="17" r="11" fill="#ffe08a"/><circle cx="13" cy="14" r="2.800" fill="#d9a544"/><circle cx="21" cy="18" r="3.400" fill="#d9a544"/><circle cx="14" cy="23" r="1.900" fill="#d9a544"/><circle cx="5" cy="7" r="1" fill="#fff7d6"/><circle cx="27" cy="5" r="1" fill="#fff7d6"/><circle cx="4" cy="25" r=".8" fill="#fff7d6"/></g>',
};

const CADENAS = '<path d="M10 15v-4q0-6 6-6t6 6v4" fill="none" stroke-width="3.500"/><rect x="7" y="14" width="18" height="13" rx="3" fill="#ffc53d"/><circle cx="16" cy="20" r="2" fill="#4b2613" stroke="none"/>';

const sapin = (x: number, y: number) => `<path d="m${x} ${y - 26} 9 12h-4l7 12h-24l7-12h-4z" fill="#3b8f58"/>`;
const pic = (x: number, base: number, demi: number, h: number, couleur: string) =>
  `<path d="M${x - demi} ${base} ${x} ${base - h}l${demi} ${h}z" fill="${couleur}"/><path d="m${x} ${base - h} ${demi * 0.36} ${h * 0.36}-${demi * 0.2}-${h * 0.05}-${demi * 0.16} ${h * 0.12}-${demi * 0.18}-${h * 0.12}-${demi * 0.18} ${h * 0.05}z" fill="#fff"/>`;
const points = (liste: [number, number][], couleur: string) =>
  liste.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 2}" fill="${couleur}"/>`).join('');

/** Le paysage de la carte, du Vallon en bas à la Lune en haut (384 × 640). */
const FOND = `<svg viewBox="0 0 384 640" aria-hidden="true">
  <defs><linearGradient id="ciel-carte" x2="0" y2="1">
    <stop offset="0" stop-color="#1c1546"/><stop offset=".2" stop-color="#57409c"/><stop offset=".33" stop-color="#f08a6c"/><stop offset=".42" stop-color="#ffd79a"/>
  </linearGradient></defs>
  <path d="M0 0h384v640H0z" fill="url(#ciel-carte)"/>
  ${points([[210, 34], [250, 70], [300, 40], [340, 84], [222, 104], [366, 30], [180, 80], [30, 140], [130, 150], [280, 108]], '#fff7d6')}
  <circle cx="40" cy="60" r="92" fill="#ffe08a"/><circle cx="8" cy="108" r="13" fill="#e0ae4c"/><circle cx="100" cy="30" r="9" fill="#e0ae4c"/><circle cx="104" cy="92" r="7" fill="#e0ae4c"/>
  <g transform="translate(-58 -30) scale(1 1.1)"><path d="M196 290q56-40 74-132h44q18 92 80 132z" fill="#6b3038"/><path d="M270 158h44l3 22-9 34-12-28-5 54-12-44-11-16z" fill="#ff6a33"/><path d="M278 158h28l-8 26-6-12-4 30-7-30z" fill="#ffd75a"/>
  <ellipse cx="292" cy="158" rx="22" ry="5" fill="#ffe27a"/><g fill="#8a5a78" opacity=".85"><circle cx="300" cy="136" r="13"/><circle cx="318" cy="122" r="17"/><circle cx="344" cy="118" r="13"/></g></g>
  <path d="M0 284h384v160H0z" fill="#2f9ed6"/><path d="M0 330q48-12 96 0t96 0 96 0 96 0v120H0z" fill="#49b9dc"/><path d="M0 374q48-12 96 0t96 0 96 0 96 0v90H0z" fill="#63d5d8"/>
  <path d="M-20 384q60-70 170-34 40 16 20 40-90 40-190 20z" fill="#ffe3a3"/><path d="M0 372q50-38 118-16 10 14-20 22-50 10-98 4z" fill="#8ed25f"/>
  <g transform="translate(52 -14)"><path d="m236 322 22 0-16-34zm-4-2-14 0 14-26z" fill="#fffaf0"/><path d="M214 325h48l-8 10h-32z" fill="#a5673a"/></g>
  ${pic(338, 500, 112, 178, '#8fa9d8')}${pic(210, 500, 84, 118, '#8fa9d8')}${pic(268, 510, 88, 150, '#6f8ec9')}
  <path d="M0 462q110-34 210 0t174-14v200H0z" fill="#a9e077"/><path d="M0 520q120-40 230-4t154-8v140H0z" fill="#8ed25f"/><path d="M0 590q100-30 200-6t184-10v70H0z" fill="#6cbc4f"/>
  ${sapin(40, 494)}${sapin(66, 504)}${sapin(352, 540)}${sapin(328, 552)}${sapin(300, 618)}${sapin(362, 624)}
  ${points([[240, 600], [260, 622], [226, 628], [280, 590], [150, 630]], '#fff')}
  <path d="M62 560C150 590 330 520 322 448S120 390 62 330 300 290 322 206 130 120 62 80" fill="none" stroke="#fff8ea" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 14"/>
</svg>`;

interface Etapes {
  config: ConfigRegion;
  racine: HTMLButtonElement;
  principal: HTMLElement;
  detail: HTMLElement;
}

/** La carte des régions : le menu principal après la première vente. */
export class EcranCarte {
  readonly page = creer('section', 'page atlas');
  private readonly liens: Liens;
  private readonly etapes: Etapes[];

  constructor(liens: Liens) {
    this.liens = liens;
    this.page.setAttribute('aria-label', 'Carte des régions');
    this.etapes = REGIONS.map((config) => this.creerEtape(config));
    const monde = creer('div', 'monde');
    monde.innerHTML = FOND; // dessin fixe, écrit dans ce fichier
    // Lu de bas en haut sur la carte, mais dans l'ordre du voyage au clavier.
    monde.append(...this.etapes.map((e) => e.racine));
    this.page.append(monde);
  }

  private creerEtape(config: ConfigRegion): Etapes {
    const principal = creer('span', 'principal-region');
    const detail = creer('span', 'detail-region');
    const cadenas = icone(CADENAS);
    cadenas.classList.add('cadenas');
    const racine = bouton('region', () => this.visiter(config),
      creer('span', 'medaille', icone(EMBLEMES[config.id]), cadenas),
      creer('span', 'plaque', creer('span', 'nom-region', config.nom), principal, detail));
    racine.dataset.region = config.id;
    return { config, racine, principal, detail };
  }

  private visiter({ id, nom }: ConfigRegion): void {
    const etat = this.liens.lireEtat();
    if (!regionOuverte(etat, id)) {
      this.liens.annoncer(`${nom} s’ouvre à ${formater(new Decimal(etoilesRequises(etat, id)))} étoiles gagnées en tout.`);
      return;
    }
    const nouvelle = id !== etat.region && !etat.ailleurs[id];
    const gains = voyager(etat, id, Date.now());
    ressentir('voyage');
    this.liens.apresVoyage();
    if (nouvelle) this.liens.annoncer(`${nom} : ${id === 'vallon' ? 'une nouvelle fromagerie à bâtir.' : TEXTES_REGLES[id].explication(etat)}`);
    else if (gains?.gt(0)) this.liens.annoncer(`${nom} : +${formater(gains)} pièces en ton absence`);
  }

  /** Vrai quand une région attend une visite : jamais ouverte, ou caisse pleine. */
  alerte(etat: Etat): boolean {
    return REGIONS.some(({ id }) => {
      if (id === etat.region) return false;
      const attente = attenteDe(etat, id, Date.now());
      return attente ? attente.pleine && attente.gains.gt(0) : regionOuverte(etat, id);
    });
  }

  /** À l'ouverture : amène la région affichée au milieu de l'écran. */
  centrer(): void {
    const { region } = this.liens.lireEtat();
    this.etapes.find((e) => e.config.id === region)?.racine.scrollIntoView({ block: 'center' });
  }

  actualiser(etat: Etat): void {
    if (this.page.hidden) return;
    for (const etape of this.etapes) this.actualiserEtape(etape, etat);
  }

  private actualiserEtape({ config, racine, principal, detail }: Etapes, etat: Etat): void {
    const ouverte = regionOuverte(etat, config.id);
    const ici = config.id === etat.region;
    const attente = ici ? null : attenteDe(etat, config.id, Date.now());
    const statut = ici ? 'ici' : attente ? 'installee' : ouverte ? 'nouvelle' : 'fermee';
    if (racine.dataset.statut !== statut) racine.dataset.statut = statut;
    const revenus = `Revenus ×${config.multiplicateur}`;
    const regle = config.id === 'vallon' ? '' : ` · ${TEXTES_REGLES[config.id].nom}`;
    if (ici) ecrire(principal, 'Tu es ici');
    else if (attente) ecrire(principal, `+${formater(attente.gains)}${attente.pleine ? ' · plein !' : ''}`);
    else if (ouverte) ecrire(principal, 'À découvrir !');
    else ecrire(principal, `${formater(etoilesTotales(etat))} / ${formater(new Decimal(etoilesRequises(etat, config.id)))} étoiles`);
    ecrire(detail, attente ? `${formater(attente.revenu)}/s · ${revenus.toLowerCase()}` : revenus + regle);
  }
}
