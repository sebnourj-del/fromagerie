import { describe, expect, it } from 'vitest';
import { BOOSTS, PRIX_LINGOTS } from '../src/config/boosts.ts';
import { OBJECTIFS } from '../src/config/objectifs.ts';
import { acheterBoost, gainsDuSaut, prendreBoostGratuit, sauterDansLeTemps } from '../src/core/boosts.ts';
import { nouvelEtat } from '../src/core/etat.ts';
import { debits } from '../src/core/formules.ts';
import { payerAbsence } from '../src/core/horsLigne.ts';
import { activerCapacite, coutRecrueLingots, effets, recruter } from '../src/core/managers.ts';
import { estAtteint, objectif, progres, recupererObjectif } from '../src/core/objectifs.ts';
import { bonusObtenus, niveauDuPalier, paliersFranchis, prochainPalier } from '../src/core/paliers.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { tick } from '../src/core/tick.ts';
import { etatAutomatique } from './aides.ts';

describe('paliers', () => {
  it('tombent à 10, 25, 50, 100, 200, 300…', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(niveauDuPalier)).toEqual([10, 25, 50, 100, 200, 300, 400, 500]);
    for (let rang = 0; rang < 15; rang++) {
      expect(paliersFranchis(niveauDuPalier(rang))).toBe(rang + 1);
      expect(paliersFranchis(niveauDuPalier(rang) - 1)).toBe(rang);
    }
  });

  it('doublent la production, ou ajoutent un travailleur puis de la vitesse', () => {
    expect(bonusObtenus('ateliers', 100)).toEqual({ production: 4, travailleur: 0, vitesse: 0 });
    expect(bonusObtenus('vente', 50)).toEqual({ production: 0, travailleur: 2, vitesse: 1 });
    const etat = nouvelEtat();
    etat.ateliers[0]!.niveau = 25;
    etat.transport.niveau = 25;
    expect(effets(etat, 0).production).toBe(4);
    expect(effets(etat, 'transport')).toMatchObject({ travailleurs: 2, force: 2, vitesse: 2 });
  });

  it('la barre va de 0 au palier suivant', () => {
    expect(prochainPalier('ateliers', 1)).toEqual({ niveau: 10, bonus: 'production', avance: 0.1 });
    expect(prochainPalier('vente', 10)).toEqual({ niveau: 25, bonus: 'vitesse', avance: 0 });
    expect(prochainPalier('vente', 150)).toEqual({ niveau: 200, bonus: 'travailleur', avance: 0.5 });
  });
});

describe('boosts', () => {
  it('le boost double les ventes, se cumule en durée, puis s’arrête', () => {
    const etat = etatAutomatique();
    etat.lingots = PRIX_LINGOTS.boost;
    const avant = debits(etat).revenu;
    expect(prendreBoostGratuit(etat)).toBe(true);
    expect(prendreBoostGratuit(etat)).toBe(false);
    expect(acheterBoost(etat)).toBe(true);
    expect(acheterBoost(etat)).toBe(false);
    expect(etat.lingots).toBe(0);
    expect(etat.boost).toBe(2 * BOOSTS.dureeS);
    expect(debits(etat).revenu.div(avant).toNumber()).toBe(2);
    for (let i = 0; i < 600; i++) tick(etat, 0.1);
    const debut = etat.gainsPartie;
    for (let i = 0; i < 30000; i++) tick(etat, 0.1);
    expect(etat.gainsPartie.sub(debut).div(3000).div(avant).toNumber()).toBeCloseTo(2, 1);
    for (let i = 0; i < 6000; i++) tick(etat, 0.1);
    expect(etat.boost).toBe(0);
    expect(debits(etat).revenu.eq(avant)).toBe(true);
  });

  it('hors ligne, le boost ne compte que pour le temps qui lui reste', () => {
    const etat = etatAutomatique();
    const { revenu } = debits(etat);
    etat.boost = 600;
    expect(payerAbsence(etat, 3600).gains.toNumber()).toBeCloseTo(revenu.toNumber() * 4200, 6);
    expect(etat.boost).toBe(0);
  });

  it('le saut verse une heure, et ne prend rien si rien ne tourne', () => {
    const etat = etatAutomatique();
    etat.lingots = PRIX_LINGOTS.saut;
    etat.boost = 100;
    const attendu = gainsDuSaut(etat);
    expect(attendu.toNumber()).toBeCloseTo(2 * 3600, 6);
    expect(sauterDansLeTemps(etat)?.eq(attendu)).toBe(true);
    expect(etat.pieces.eq(attendu)).toBe(true);
    expect(sauterDansLeTemps(etat)).toBeNull();
    const vide = nouvelEtat();
    vide.lingots = 500;
    expect(sauterDansLeTemps(vide)).toBeNull();
    expect(vide.lingots).toBe(500);
  });

  it('un manager peut se payer en lingots', () => {
    const etat = nouvelEtat();
    expect(recruter(etat, 0, 'caillette', 'lingots')).toBe(false);
    etat.lingots = coutRecrueLingots('caillette');
    expect(recruter(etat, 0, 'caillette', 'lingots')).toBe(true);
    expect(etat.lingots).toBe(0);
    expect(etat.pieces.eq(0)).toBe(true);
  });
});

describe('objectifs', () => {
  it('ne se récupère qu’une fois atteint, puis laisse la place au suivant', () => {
    const etat = nouvelEtat();
    expect(recupererObjectif(etat, 0)).toBe(0);
    etat.ateliers[0]!.niveau = 10;
    expect(recupererObjectif(etat, 0)).toBe(OBJECTIFS[0]!.lingots);
    expect(etat.lingots).toBe(OBJECTIFS[0]!.lingots);
    expect(etat.objectifs).toEqual([3, 1, 2]);
    expect(recupererObjectif(etat, 0)).toBe(0);
  });

  it('compte les capacités lancées et les recrutements', () => {
    const etat = etatAutomatique();
    activerCapacite(etat, 0);
    activerCapacite(etat, 0);
    expect(progres(etat, { type: 'capacites', valeur: 5, lingots: 1 })).toBe(1);
    etat.recrutementsTotal = 4;
    expect(progres(etat, { type: 'recrutements', valeur: 5, lingots: 1 })).toBe(4);
  });

  it('la suite est sans fin, et un même but ne baisse jamais', () => {
    const hauts = new Map<string, number>();
    for (let n = 0; n < 400; n++) {
      const but = objectif(n);
      const cle = but.type === 'niveau' ? `niveau ${but.cible}` : but.type;
      expect(but.valeur).toBeGreaterThan(hauts.get(cle) ?? 0);
      expect(but.lingots).toBeGreaterThan(0);
      hauts.set(cle, but.valeur);
    }
    expect(estAtteint(nouvelEtat(), 399)).toBe(false);
  });
});

describe('anciennes sauvegardes', () => {
  it('une partie J2 reçoit trois objectifs et zéro lingot', () => {
    const { lingots, boost, rechargeBoost, capacitesLancees, objectifs, prochainObjectif, ...v2 } = etatAutomatique();
    const etat = deserialiser(JSON.stringify({ ...v2, version: 2 }));
    expect(etat).toMatchObject({ version: 8, lingots, boost, rechargeBoost, capacitesLancees, objectifs, prochainObjectif });
    expect(etat.ateliers[0]!.enPoste).toBe('presure');
  });

  it('une partie J4 garde ses objectifs et s’installe au Vallon', () => {
    const { region, ailleurs, ...v4 } = etatAutomatique();
    const etat = deserialiser(JSON.stringify({ ...v4, version: 4, objectifs: [25, 26, 30], prochainObjectif: 31, etoiles: '12' }));
    expect(etat).toMatchObject({ region, ailleurs, objectifs: [25, 27, 31], prochainObjectif: 32 });
    expect(etat.etoiles.toNumber()).toBe(30);
    expect(objectif(26)).toMatchObject({ type: 'regions', valeur: 2 });
  });

  it('refuse des objectifs incohérents', () => {
    for (const faux of [[0, 0, 1], [0, 1], [0, 1, 99]]) {
      expect(() => deserialiser(serialiser({ ...nouvelEtat(), objectifs: faux }))).toThrow();
    }
  });
});
