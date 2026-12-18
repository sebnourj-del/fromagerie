import { REGLES_REGIONS, type IdRegion } from '../config/regions.ts';
import type { Etat } from '../core/etat.ts';
import { formaterDuree } from '../core/nombres.ts';
import { bonusNeige, declencherEruption, maree } from '../core/regles.ts';
import { bouton, creer, ecrire } from './dom.ts';
import { ressentir } from './sensations.ts';

interface Liens {
  lireEtat: () => Etat;
  apresAction: () => void;
  annoncer: (message: string) => void;
}

const { montagne, mer, volcan } = REGLES_REGIONS;
const pourcent = (part: number) => `+${Math.round(part * 100)} %`;

/** Nom court sur la carte, puis explication complète. */
export const TEXTES_REGLES: Record<Exclude<IdRegion, 'vallon'>, { nom: string; explication: string }> = {
  montagne: { nom: 'boule de neige', explication: `Chaque vente grossit la boule de neige : jusqu’à ${pourcent(montagne.max)} de revenus. Elle fond si tu t’absentes.` },
  mer: { nom: 'marées', explication: `À marée haute, le fromage se vend ×${mer.prix}. Garde tes capacités pour ce moment !` },
  volcan: { nom: 'éruptions', explication: `Réveille le volcan : tes ateliers vont ×${volcan.cadence} plus vite pendant ${formaterDuree(volcan.dureeS)}.` },
  lune: { nom: 'faible gravité', explication: 'Le monte-charge vole, mais le marché est très loin : soigne ta camionnette !' },
};

interface Affichage {
  titre: string;
  detail: string;
  ton: 'calme' | 'actif' | 'pret';
}

function affichage(etat: Etat): Affichage | null {
  switch (etat.region) {
    case 'vallon': return null;
    case 'montagne': {
      const bonus = bonusNeige(etat);
      return { titre: `Boule de neige ${pourcent(bonus)}`, detail: bonus >= montagne.max ? 'Au maximum !' : 'Grossit à chaque vente', ton: bonus > 0 ? 'actif' : 'calme' };
    }
    case 'mer': {
      const { haute, reste } = maree(etat);
      return haute
        ? { titre: `Marée haute ×${mer.prix}`, detail: `Encore ${formaterDuree(reste)}`, ton: 'actif' }
        : { titre: 'Marée basse', detail: `Monte dans ${formaterDuree(reste)}`, ton: 'calme' };
    }
    case 'volcan':
      if (etat.eruption > 0) return { titre: `Éruption ×${volcan.cadence}`, detail: `Encore ${formaterDuree(etat.eruption)}`, ton: 'actif' };
      return etat.rechargeEruption > 0
        ? { titre: 'Volcan endormi', detail: `Prêt dans ${formaterDuree(etat.rechargeEruption)}`, ton: 'calme' }
        : { titre: 'Réveiller le volcan', detail: `Ateliers ×${volcan.cadence}`, ton: 'pret' };
    case 'lune': return { titre: 'Faible gravité', detail: 'Marché lointain', ton: 'calme' };
  }
}

/** Panneau posé dans le ciel : il montre la règle de la région, et la déclenche au Volcan. */
export function creerRegle(liens: Liens): { element: HTMLElement; actualiser: (etat: Etat) => void } {
  const titre = creer('b');
  const detail = creer('span');
  const element = bouton('regle', () => {
    const etat = liens.lireEtat();
    if (declencherEruption(etat)) {
      ressentir('capacite');
      liens.annoncer(`Le volcan se réveille : ateliers ×${volcan.cadence} !`);
      liens.apresAction();
    } else if (etat.region !== 'vallon') liens.annoncer(TEXTES_REGLES[etat.region].explication);
  }, titre, detail);
  const actualiser = (etat: Etat) => {
    const voulu = affichage(etat);
    if (element.hidden !== !voulu) element.hidden = !voulu;
    if (!voulu) return;
    ecrire(titre, voulu.titre);
    ecrire(detail, voulu.detail);
    if (element.dataset.ton !== voulu.ton) element.dataset.ton = voulu.ton;
  };
  return { element, actualiser };
}
