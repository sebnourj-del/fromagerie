import { REGLES_REGIONS, type IdRegion } from '../config/regions.ts';
import type { Etat } from '../core/etat.ts';
import { formaterDuree } from '../core/nombres.ts';
import { bonusNeige, cadenceEruption, declencherEruption, maree, neigeMax, prixMaree } from '../core/regles.ts';
import { bouton, creer, ecrire } from './dom.ts';
import { ressentir } from './sensations.ts';

interface Liens {
  lireEtat: () => Etat;
  apresAction: () => void;
  annoncer: (message: string) => void;
}

const { volcan } = REGLES_REGIONS;
const fois = (n: number) => `×${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}`;
const pourcent = (part: number) => `+${Math.round(part * 100)} %`;

/** Nom court sur la carte, puis explication complète. */
export const TEXTES_REGLES: Record<Exclude<IdRegion, 'vallon'>, { nom: string; explication: (etat: Etat) => string }> = {
  montagne: { nom: 'boule de neige', explication: (etat) => `Chaque vente grossit la boule de neige : jusqu’à ${pourcent(neigeMax(etat))} de revenus. Elle fond si tu t’absentes.` },
  mer: { nom: 'marées', explication: (etat) => `À marée haute, le fromage se vend ${fois(prixMaree(etat))}. Garde tes capacités pour ce moment !` },
  volcan: { nom: 'éruptions', explication: (etat) => `Réveille le volcan : tes ateliers vont ${fois(cadenceEruption(etat))} plus vite pendant ${formaterDuree(volcan.dureeS)}.` },
  lune: { nom: 'faible gravité', explication: () => 'Le monte-charge vole, mais le marché est très loin : soigne ta camionnette !' },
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
      return { titre: `Boule de neige ${pourcent(bonus)}`, detail: bonus >= neigeMax(etat) ? 'Au maximum !' : 'Grossit à chaque vente', ton: bonus > 0 ? 'actif' : 'calme' };
    }
    case 'mer': {
      const { haute, reste } = maree(etat);
      return haute
        ? { titre: `Marée haute ${fois(prixMaree(etat))}`, detail: `Encore ${formaterDuree(reste)}`, ton: 'actif' }
        : { titre: 'Marée basse', detail: `Monte dans ${formaterDuree(reste)}`, ton: 'calme' };
    }
    case 'volcan':
      if (etat.eruption > 0) return { titre: `Éruption ${fois(cadenceEruption(etat))}`, detail: `Encore ${formaterDuree(etat.eruption)}`, ton: 'actif' };
      return etat.rechargeEruption > 0
        ? { titre: 'Volcan endormi', detail: `Prêt dans ${formaterDuree(etat.rechargeEruption)}`, ton: 'calme' }
        : { titre: 'Réveiller le volcan', detail: `Ateliers ${fois(cadenceEruption(etat))}`, ton: 'pret' };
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
      liens.annoncer(`Le volcan se réveille : ateliers ${fois(cadenceEruption(etat))} !`);
      liens.apresAction();
    } else if (etat.region !== 'vallon') liens.annoncer(TEXTES_REGLES[etat.region].explication(etat));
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
