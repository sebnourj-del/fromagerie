import { describe, expect, it } from 'vitest';
import { HORS_LIGNE } from '../src/config/regles.ts';
import { acheter, offre } from '../src/core/actions.ts';
import { nouvelEtat } from '../src/core/etat.ts';
import { debits } from '../src/core/formules.ts';
import { doubler, payerAbsence, tempsEcoule } from '../src/core/horsLigne.ts';
import { activerCapacite, candidats, coutRecrue, effets, mettreEnPoste, recruter } from '../src/core/managers.ts';
import { Decimal } from '../src/core/nombres.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { tick } from '../src/core/tick.ts';
import { etatAutomatique, poster } from './aides.ts';

describe('recrutement', () => {
  it('sans manager, rien ne bouge tout seul', () => {
    const etat = nouvelEtat();
    for (let i = 0; i < 600; i++) tick(etat, 0.1);
    expect(etat.ateliers[0]!.stock.eq(0)).toBe(true);
  });

  it('propose trois candidats du bon métier, et seulement ceux-là', () => {
    const etat = nouvelEtat();
    etat.pieces = new Decimal(1e9);
    expect(candidats(etat, 'vente').map((c) => c.id)).toEqual(['cageot', 'klaxon', 'balance']);
    expect(recruter(etat, 'vente', 'croute')).toBe(false);
    expect(recruter(etat, 'vente', 'poulie')).toBe(false);
  });

  it('fait payer, met en poste, augmente le prix et fusionne les doubles', () => {
    const etat = nouvelEtat();
    expect(recruter(etat, 0, 'caillette')).toBe(false);
    etat.pieces = new Decimal(1e6);
    const prix = coutRecrue(etat, 0, 'caillette');
    expect(recruter(etat, 0, 'caillette')).toBe(true);
    expect(etat.pieces.toNumber()).toBeCloseTo(1e6 - prix.toNumber(), 6);
    expect(etat.ateliers[0]!.enPoste).toBe('caillette');
    expect(coutRecrue(etat, 0, 'caillette').gt(prix)).toBe(true);
    recruter(etat, 0, 'caillette');
    expect(etat.ateliers[0]!.recrues).toHaveLength(1);
    expect(etat.ateliers[0]!.recrues[0]!.niveau).toBe(2);
    expect(effets(etat.ateliers[0]!).production).toBeCloseTo(1.2, 10);
  });

  it('un nouveau venu prend le poste, et on peut remettre l’ancien', () => {
    const etat = nouvelEtat();
    etat.pieces = new Decimal(1e6);
    recruter(etat, 0, 'caillette');
    recruter(etat, 0, 'presure');
    expect(etat.ateliers[0]!.enPoste).toBe('presure');
    expect(mettreEnPoste(etat, 0, 'caillette')).toBe(true);
    expect(mettreEnPoste(etat, 0, 'rocaille')).toBe(false);
  });

  it('le bonus de coût baisse vraiment le prix payé', () => {
    const etat = nouvelEtat();
    const plein = offre(etat, 0, 10).cout;
    poster(etat.ateliers[0]!, 'presure');
    const reduit = offre(etat, 0, 10).cout;
    expect(reduit.div(plein).toNumber()).toBeCloseTo(0.8, 10);
    etat.pieces = reduit;
    expect(acheter(etat, 0, 10)).toBe(true);
    expect(etat.pieces.toNumber()).toBeCloseTo(0, 8);
  });
});

describe('capacités', () => {
  it('accélère, s’arrête, puis se recharge', () => {
    const etat = etatAutomatique();
    const avant = debits(etat).ateliers;
    expect(activerCapacite(etat, 0)).toBe(true);
    expect(debits(etat).ateliers.div(avant).toNumber()).toBeCloseTo(3, 10);
    expect(activerCapacite(etat, 0)).toBe(false);
    for (let i = 0; i < 1801; i++) tick(etat, 0.1);
    expect(debits(etat).ateliers.eq(avant)).toBe(true);
    expect(activerCapacite(etat, 0)).toBe(false);
    for (let i = 0; i < 10210; i++) tick(etat, 0.1);
    expect(activerCapacite(etat, 0)).toBe(true);
  });

  it.each(['poulie', 'contrepoids', 'grandcable'])('le débit simulé suit la formule avec %s et sa capacité', (id) => {
    const etat = etatAutomatique();
    etat.ateliers[0]!.niveau = 5000;
    etat.vente.niveau = 60;
    etat.transport.recrues = [];
    poster(etat.transport, id, 2);
    etat.transport.recrues[0]!.effet = 1e6;
    const { transport, goulot } = debits(etat);
    expect(goulot).toBe('transport');
    for (let i = 0; i < 3000; i++) tick(etat, 0.1);
    const avant = etat.gainsPartie;
    for (let i = 0; i < 20000; i++) tick(etat, 0.1);
    expect(Math.abs(etat.gainsPartie.sub(avant).div(2000).div(transport).toNumber() - 1)).toBeLessThan(0.02);
  });
});

describe('hors ligne', () => {
  const JOUR = 86400;

  it('ignore une horloge reculée ou inconnue', () => {
    expect(tempsEcoule(nouvelEtat(5000), 1000)).toBe(0);
    expect(tempsEcoule(nouvelEtat(0), 1e12)).toBe(0);
    expect(tempsEcoule(nouvelEtat(1000), 61000)).toBe(60);
    expect(payerAbsence(etatAutomatique(), -500).gains.eq(0)).toBe(true);
  });

  it('paie le revenu du goulot, plafonné', () => {
    const etat = etatAutomatique();
    const { revenu } = debits(etat);
    expect(payerAbsence(etat, 600).gains.toNumber()).toBeCloseTo(revenu.toNumber() * 600, 6);
    const long = payerAbsence(etat, 30 * JOUR);
    expect(long.comptees).toBe(HORS_LIGNE.plafondS);
    expect(long.gains.toNumber()).toBeCloseTo(revenu.toNumber() * HORS_LIGNE.plafondS, 6);
    expect(etat.gainsPartie.eq(etat.pieces)).toBe(true);
  });

  it('ne compte que les étapes avec un manager', () => {
    const etat = etatAutomatique();
    etat.ateliers.push({ ...etat.ateliers[0]!, recrues: [], enPoste: null, niveau: 500 });
    const retour = payerAbsence(etat, 100);
    expect(retour.gains.toNumber()).toBeCloseTo(200, 6);
    expect(retour.equipeComplete).toBe(false);
    etat.vente.enPoste = null;
    expect(payerAbsence(etat, 100).gains.eq(0)).toBe(true);
  });

  it('double une seule fois, puis attend la recharge', () => {
    const etat = etatAutomatique();
    const retour = payerAbsence(etat, 600);
    expect(doubler(etat, retour)).toBe(true);
    expect(etat.pieces.eq(retour.gains.mul(2))).toBe(true);
    expect(doubler(etat, retour)).toBe(false);
    payerAbsence(etat, HORS_LIGNE.rechargeDoublerS);
    expect(doubler(etat, retour)).toBe(true);
  });
});

describe('migration', () => {
  it('une partie J1 garde ses niveaux et reçoit ses managers', () => {
    const etape = { niveau: 7, automatique: true, enMarche: false };
    const navette = { ...etape, phase: 'repos', reste: 0, duree: 0, charge: '0' };
    const v1 = {
      version: 1, pieces: '123', gainsPartie: '456', quai: '0', tempsJeu: 12,
      ateliers: [{ ...etape, stock: '3', progression: 0.5 }], transport: { ...navette, etage: 1 }, vente: navette,
    };
    const etat = deserialiser(JSON.stringify(v1));
    expect(etat.ateliers[0]).toMatchObject({ niveau: 7, enPoste: 'caillette' });
    expect(etat.transport.enPoste).toBe('poulie');
    expect(etat.vente.enPoste).toBe('cageot');
    expect(tempsEcoule(etat, Date.now())).toBe(0);
    expect(serialiser(deserialiser(serialiser(etat)))).toBe(serialiser(etat));
  });
});
