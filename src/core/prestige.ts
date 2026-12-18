import { PRESTIGE } from '../config/prestige.ts';
import { nouvelEtat, type Etat } from './etat.ts';
import { caisseDeDepart } from './etoiles.ts';
import { placerEquipeDeDepart } from './managers.ts';
import { Decimal } from './nombres.ts';

/** Étoiles gagnées si on vendait maintenant. Rien sous le seuil. */
export function etoilesPossibles(gains: Decimal): Decimal {
  if (gains.lt(PRESTIGE.seuil)) return new Decimal(0);
  return gains.div(PRESTIGE.seuil).sqrt().mul(PRESTIGE.k).add(1e-9).floor();
}

/** Gains de la partie nécessaires pour obtenir ce nombre d'étoiles. */
export function gainsPourEtoiles(etoiles: Decimal): Decimal {
  return Decimal.max(etoiles.div(PRESTIGE.k).pow(2), 1).mul(PRESTIGE.seuil);
}

/** Vend la fromagerie : tout repart de zéro sauf les étoiles, les lingots, les boosts et les objectifs. */
export function vendreFromagerie(etat: Etat): Decimal {
  const gagnees = etoilesPossibles(etat.gainsPartie);
  if (gagnees.lte(0)) return gagnees;
  const neuf = nouvelEtat(etat.derniereVisite);
  Object.assign(etat, {
    pieces: caisseDeDepart(etat.ameliorations.caisse),
    gainsPartie: neuf.gainsPartie,
    ateliers: neuf.ateliers,
    transport: neuf.transport,
    quai: neuf.quai,
    vente: neuf.vente,
    etoiles: etat.etoiles.add(gagnees),
    prestiges: etat.prestiges + 1,
  } satisfies Partial<Etat>);
  placerEquipeDeDepart(etat);
  return gagnees;
}
