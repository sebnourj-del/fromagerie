import { describe, expect, it } from 'vitest';
import { REGLES_REGIONS, type IdRegion } from '../src/config/regions.ts';
import { nouvelEtat, toutesLesCibles, type Etat } from '../src/core/etat.ts';
import { debits, multiplicateurRevenu } from '../src/core/formules.ts';
import { payerAbsence } from '../src/core/horsLigne.ts';
import { effets, recruter } from '../src/core/managers.ts';
import { Decimal } from '../src/core/nombres.ts';
import { vendreFromagerie } from '../src/core/prestige.ts';
import { regionOuverte, voyager } from '../src/core/regions.ts';
import { bonusNeige, declencherEruption, maree } from '../src/core/regles.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { tick } from '../src/core/tick.ts';

const { montagne, mer, volcan, lune } = REGLES_REGIONS;

/** Une fromagerie automatique dans cette région. */
function fromagerie(region: IdRegion): Etat {
  const etat = Object.assign(nouvelEtat(), { region, pieces: new Decimal(1e6), prestiges: 1 });
  for (const cible of toutesLesCibles(etat)) recruter(etat, cible, { transport: 'poulie', vente: 'cageot' }[cible as string] ?? 'caillette');
  return etat;
}
const revenuAbsent = (etat: Etat) => debits(etat, { seulementAuto: true, capacites: false, boost: false }).revenu.toNumber();

describe('règles des régions', () => {
  it('Montagne : la boule grossit à chaque vente, plafonne, et fond en cas d’absence', () => {
    const etat = fromagerie('montagne');
    const sans = multiplicateurRevenu(etat).toNumber();
    let ventes = 0;
    while (ventes < 5) ventes += tick(etat, 0.1).length;
    expect(bonusNeige(etat)).toBeCloseTo(5 * montagne.parVente);
    expect(multiplicateurRevenu(etat).toNumber()).toBeCloseTo(sans * (1 + 5 * montagne.parVente));
    while (ventes < 70) ventes += tick(etat, 0.1).length;
    expect(bonusNeige(etat)).toBe(montagne.max);
    payerAbsence(etat, 100);
    expect(bonusNeige(etat)).toBe(0);
  });

  it('Mer : la marée haute multiplie le prix, puis redescend', () => {
    const etat = fromagerie('mer');
    const bas = multiplicateurRevenu(etat).toNumber();
    expect(maree(etat)).toMatchObject({ haute: false, reste: mer.periodeS - mer.hauteS });
    etat.tempsJeu = mer.periodeS - mer.hauteS;
    expect(maree(etat)).toMatchObject({ haute: true, depuis: 0, reste: mer.hauteS });
    expect(multiplicateurRevenu(etat).toNumber()).toBeCloseTo(bas * mer.prix);
    etat.tempsJeu = mer.periodeS;
    expect(maree(etat).haute).toBe(false);
  });

  it('Volcan : l’éruption accélère les ateliers seulement, puis se recharge', () => {
    const etat = fromagerie('volcan');
    const avant = effets(etat, 0).cadence;
    expect(declencherEruption(etat)).toBe(true);
    expect(declencherEruption(etat)).toBe(false);
    expect(effets(etat, 0).cadence).toBeCloseTo(avant * volcan.cadence);
    expect(effets(etat, 'transport').cadence).toBe(1);
    for (let i = 0; i < volcan.dureeS * 10 + 2; i++) tick(etat, 0.1);
    expect(effets(etat, 0).cadence).toBeCloseTo(avant);
    for (let i = 0; i < (volcan.rechargeS - volcan.dureeS) * 10; i++) tick(etat, 0.1);
    expect(declencherEruption(etat)).toBe(true);
    expect(declencherEruption(fromagerie('vallon'))).toBe(false);
  });

  it('Lune : monte-charge plus rapide, marché plus loin, même en l’absence du joueur', () => {
    const [ici, la] = [fromagerie('lune'), fromagerie('vallon')];
    expect(effets(ici, 'transport', false).vitesse).toBeCloseTo(effets(la, 'transport', false).vitesse * lune.monteCharge);
    expect(effets(ici, 'vente', false).vitesse).toBeCloseTo(effets(la, 'vente', false).vitesse / lune.distanceMarche);
  });

  it('neige, marée et éruption ne comptent pas hors ligne', () => {
    for (const region of ['montagne', 'mer', 'volcan'] as const) {
      const etat = fromagerie(region);
      const calme = revenuAbsent(etat);
      Object.assign(etat, { neige: 50, eruption: 20, tempsJeu: mer.periodeS - 1 });
      expect(revenuAbsent(etat)).toBeCloseTo(calme);
    }
  });

  it('un voyage ou une vente calme la région', () => {
    const etat = fromagerie('montagne');
    etat.neige = 30;
    voyager(etat, 'vallon', 1);
    expect(etat.neige).toBe(0);
    Object.assign(etat, { neige: 30, eruption: 9, gainsPartie: new Decimal(1e12) });
    vendreFromagerie(etat);
    expect(etat).toMatchObject({ neige: 0, eruption: 0 });
  });

  it('les étoiles du Vallon d’une partie v6 gardent leur valeur, affichées ou non', () => {
    const etat = Object.assign(fromagerie('vallon'), { etoiles: new Decimal(20) });
    const enV6 = () => deserialiser(JSON.stringify({ ...etat, version: 6 }));
    expect(enV6().etoiles.toNumber()).toBe(50);
    expect(multiplicateurRevenu(enV6()).toNumber()).toBeCloseTo(3);
    voyager(etat, 'montagne', 1);
    const la = enV6();
    expect(la.region === 'montagne' ? la.ailleurs.vallon?.etoiles.toNumber() : la.etoiles.toNumber()).toBe(50);
  });

  it('une sauvegarde v6 est reprise, et une région déjà installée reste ouverte', () => {
    const { neige: _n, eruption: _e, rechargeEruption: _r, ...v6 } = fromagerie('mer');
    const etat = deserialiser(JSON.stringify({ ...v6, version: 6 }));
    expect(etat).toMatchObject({ version: 7, neige: 0, eruption: 0, rechargeEruption: 0 });
    expect(regionOuverte(etat, 'mer')).toBe(true);
    voyager(etat, 'vallon', 1);
    expect(regionOuverte(etat, 'mer')).toBe(true);
    expect(serialiser(deserialiser(serialiser(etat)))).toBe(serialiser(etat));
  });
});
