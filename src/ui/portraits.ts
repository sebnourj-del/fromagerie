import type { ConfigManager, Passif, Rarete } from '../config/managers.ts';
import type { Capacite } from '../config/managers.ts';
import { PALIERS, type BonusPalier } from '../config/paliers.ts';
import { formaterDuree } from '../core/nombres.ts';
import { icone } from './dom.ts';

/** Chaque rareté a son couvre-chef, dessiné au-dessus d'une tête de souris. */
const ACCESSOIRES: Record<Rarete, (couleur: string) => string> = {
  commun: (c) => `<path d="M6 12q1-8 10-8t10 8z" fill="${c}"/>`,
  rare: (c) => `<path d="M6 12q1-8 10-8t10 8z" fill="${c}"/><circle cx="11.500" cy="18" r="4" fill="#ffffff60"/><circle cx="20.500" cy="18" r="4" fill="#ffffff60"/>`,
  épique: (c) => `<path d="M9 11V2h14v9h4v2H5v-2z" fill="${c}"/><path d="M16 24q-5-2-7 2 5 2 7-1 2 3 7 1-2-4-7-2z" fill="#5a3c22" stroke-width="1.500"/>`,
  légendaire: () => '<path d="M7 12 5 3l6 4 5-6 5 6 6-4-2 9z" fill="#ffc933"/><circle cx="16" cy="8.500" r="1.800" fill="#e2353f" stroke-width="1.200"/>',
};

export function portrait({ rarete, couleur }: ConfigManager): SVGElement {
  return icone(`<g stroke-width="1.600">
    <circle cx="6" cy="12" r="5.500" fill="#e0b88f"/><circle cx="26" cy="12" r="5.500" fill="#e0b88f"/>
    <ellipse cx="6" cy="12.5" rx="3" ry="3" fill="#ffa9a0" stroke="none"/><ellipse cx="26" cy="12.5" rx="3" ry="3" fill="#ffa9a0" stroke="none"/>
    <path d="M5 33q2-7 11-7t11 7z" fill="${couleur}"/>
    <ellipse cx="16" cy="19" rx="11.500" ry="9.500" fill="#f5dcbd"/>
    <ellipse cx="16" cy="23.500" rx="6" ry="4" fill="#fff6e8" stroke="none"/>
    <ellipse cx="8" cy="22" rx="2" ry="1.3" fill="#ff9c8f" stroke="none"/><ellipse cx="24" cy="22" rx="2" ry="1.3" fill="#ff9c8f" stroke="none"/>
    <ellipse cx="11.5" cy="18" rx="1.8" ry="2.5" fill="#4b2613" stroke="none"/><ellipse cx="20.5" cy="18" rx="1.8" ry="2.5" fill="#4b2613" stroke="none"/>
    <circle cx="12.100" cy="17" r=".7" fill="#fff" stroke="none"/><circle cx="21.100" cy="17" r=".7" fill="#fff" stroke="none"/>
    <ellipse cx="16" cy="21.500" rx="2.200" ry="1.500" fill="#ff7d7d" stroke-width="1.200"/>
    ${ACCESSOIRES[rarete](couleur)}</g>`);
}

const pourcent = (v: number) => Math.round(v * 100);

export function textePassif({ type, valeur }: Passif, niveau: number): string {
  const total = valeur * niveau;
  if (type === 'cout') return `Améliorations −${pourcent(1 - 1 / (1 + total))} %`;
  const noms = { production: 'Production', vitesse: 'Vitesse de trajet', force: 'Charge' };
  return `${noms[type]} +${pourcent(total)} %`;
}

export function textePalier(bonus: BonusPalier): string {
  if (bonus === 'travailleur') return 'une souris de plus';
  return `${bonus === 'production' ? 'production' : 'vitesse'} ×${PALIERS.facteur}`;
}

/** Version courte pour les petits boutons : « ×3 » ou « −50 % ». */
export function effetCourt({ type, facteur }: Capacite): string {
  return type === 'cadence' ? `×${facteur}` : `−${pourcent(1 - 1 / facteur)} %`;
}

export function texteCapacite(capacite: Capacite): string {
  const quoi = capacite.type === 'cadence' ? 'Cadence' : 'Améliorations';
  return `${quoi} ${effetCourt(capacite)} pendant ${formaterDuree(capacite.duree)}`;
}
