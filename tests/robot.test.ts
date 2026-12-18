import { expect, it } from 'vitest';
import { acheter, debloquerAtelier, toucher, type ModeAchat } from '../src/core/actions.ts';
import { acheterBoost, prendreBoostGratuit, sauterDansLeTemps } from '../src/core/boosts.ts';
import { nouvelEtat, toutesLesCibles, type Etat } from '../src/core/etat.ts';
import { acheterAmelioration } from '../src/core/etoiles.ts';
import { affiner } from '../src/core/affinage.ts';
import { acheterCave } from '../src/core/cave.ts';
import { doubler, payerAbsence } from '../src/core/horsLigne.ts';
import { activerCapacite, candidats, recruter } from '../src/core/managers.ts';
import { Decimal } from '../src/core/nombres.ts';
import { recupererDefi, renouvelerDefis } from '../src/core/defis.ts';
import { recupererObjectif } from '../src/core/objectifs.ts';
import { vendreFromagerie } from '../src/core/prestige.ts';
import { voyager } from '../src/core/regions.ts';
import { declencherEruption } from '../src/core/regles.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { tick } from '../src/core/tick.ts';
import { CAVE } from '../src/config/affinage.ts';
import { AMELIORATIONS } from '../src/config/prestige.ts';
import { REGIONS } from '../src/config/regions.ts';

/** Hasard reproductible : la même graine rejoue la même partie. */
function hasard(graine: number): () => number {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Une action au hasard parmi toutes celles du jeu. */
function agir(etat: Etat, h: () => number, maintenant: number): void {
  const parmi = <T>(liste: readonly T[]): T => liste[Math.floor(h() * liste.length)]!;
  const cible = parmi(toutesLesCibles(etat));
  const actions = [
    () => toucher(etat, cible),
    () => acheter(etat, cible, parmi<ModeAchat>([1, 10, 100, 'max'])),
    () => acheter(etat, cible, 'max'),
    () => debloquerAtelier(etat),
    () => recruter(etat, cible, parmi(candidats(etat, cible)).id, parmi(['pieces', 'lingots'] as const)),
    () => activerCapacite(etat, cible),
    () => declencherEruption(etat),
    () => recupererObjectif(etat, Math.floor(h() * 3)),
    () => recupererDefi(etat, Math.floor(h() * 3)),
    // Des journées d'une demi-heure, pour en voir passer beaucoup.
    () => renouvelerDefis(etat, Math.floor(maintenant / 18e5)),
    () => parmi([prendreBoostGratuit, acheterBoost, sauterDansLeTemps])(etat),
    () => acheterAmelioration(etat, parmi(AMELIORATIONS).id),
    () => { if (h() < 0.05) vendreFromagerie(etat); },
    () => { if (h() < 0.02) affiner(etat); },
    () => acheterCave(etat, parmi(CAVE).id),
    () => { if (h() < 0.1) voyager(etat, parmi(REGIONS).id, maintenant); },
    () => { if (h() < 0.1) doubler(etat, payerAbsence(etat, h() * 1e5)); },
    // Un coup de pouce, pour visiter aussi la fin du jeu.
    () => { if (h() < 0.05) etat.pieces = etat.pieces.add(1).mul(new Decimal(10).pow(h() * 6)); },
  ];
  parmi(actions)();
}

it.each([1, 2, 3, 4, 5, 6, 7, 8])('un robot joue au hasard sans jamais casser la partie (graine %i)', (graine) => {
  const h = hasard(graine);
  let etat = nouvelEtat(1e12);
  let maintenant = 1e12;
  for (let i = 0; i < 4000; i++) {
    agir(etat, h, maintenant);
    const pas = h() < 0.9 ? 0.1 : h() * 30;
    maintenant += pas * 1000;
    tick(etat, pas);
    if (i % 20 > 0) continue;
    // La relecture refuse tout nombre négatif, infini ou invalide.
    const texte = serialiser(etat);
    etat = deserialiser(texte);
    expect(serialiser(etat)).toBe(texte);
  }
  expect(etat.gainsPartie.gte(0)).toBe(true);
});
